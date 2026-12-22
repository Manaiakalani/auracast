"""LJ733 / BG02 still upload over the FitPro UART.

SuperBand on the iPhone sent one 240×240 JPEG to this badge on 2026-12-21.
The badge answered the finish with status 2. The file is a 4-byte big-endian
JPEG length followed by the JPEG. Chunks carry a 32-bit sum of the sequence
bytes plus the file bytes in that chunk. The finish carries the 32-bit sum of
the file alone. This module does not send find-device or an OTA command.
"""

from __future__ import annotations

import asyncio
import time
from collections.abc import Callable
from dataclasses import dataclass

from .link import Link
from .upload import UploadError, _listen, _wait

# Captured start used this block, not the DG01 capture's 15 a2 00 08.
MID4 = bytes.fromhex("15a20208")
# SuperBand put 5000 file bytes in the first chunk and the rest in the second.
CHUNK_FILE_BYTES = 5000
# Each logical frame was split into 502-byte write-without-response pieces.
ATT_PIECE = 502
# cd 00 06 15 01 06 00 01 00, the write immediately before the accepted start.
PREPARE = bytes.fromhex("cd0006150106000100")

FATAL_STATUS = {
    1: "check failed",
    3: "battery low",
    4: "charging",
    5: "out of memory",
    7: "not ready",
}


@dataclass(frozen=True)
class FitProFrame:
    cmd: int
    sub: int
    payload: bytes


def fitpro_frame(cmd: int, sub: int, payload: bytes = b"") -> bytes:
    """0xCD, big-endian (total-3), cmd, 0x01, sub, big-endian payload length, payload."""
    total = 8 + len(payload)
    length_field = total - 3
    return bytes((
        0xCD,
        (length_field >> 8) & 0xFF,
        length_field & 0xFF,
        cmd & 0xFF,
        0x01,
        sub & 0xFF,
        (len(payload) >> 8) & 0xFF,
        len(payload) & 0xFF,
    )) + payload


def parse_fitpro(data: bytes) -> FitProFrame | None:
    if len(data) < 8 or data[0] != 0xCD:
        return None
    total = int.from_bytes(data[1:3], "big") + 3
    if total != len(data) or total < 8:
        return None
    payload_len = int.from_bytes(data[6:8], "big")
    if payload_len != total - 8 or data[4] != 0x01:
        return None
    return FitProFrame(data[3], data[5], data[8:])


def bg02_file(jpeg: bytes) -> bytes:
    return len(jpeg).to_bytes(4, "big") + jpeg


def jpeg_size(jpeg: bytes) -> tuple[int, int] | None:
    """Return the SOF width and height when this JPEG has a start-of-frame marker."""
    if not jpeg.startswith(b"\xff\xd8"):
        return None
    index = 2
    while index + 8 < len(jpeg):
        if jpeg[index] != 0xFF:
            index += 1
            continue
        marker = jpeg[index + 1]
        if marker in (0xD8, 0xD9, 0x01) or 0xD0 <= marker <= 0xD7:
            index += 2
            continue
        if index + 4 > len(jpeg):
            return None
        segment = int.from_bytes(jpeg[index + 2:index + 4], "big")
        if segment < 2:
            return None
        if marker in (0xC0, 0xC1, 0xC2) and index + 9 <= len(jpeg):
            height = int.from_bytes(jpeg[index + 5:index + 7], "big")
            width = int.from_bytes(jpeg[index + 7:index + 9], "big")
            return width, height
        index += 2 + segment
    return None


def start_frame(file_len: int) -> bytes:
    payload = bytes((0, 0)) + MID4 + bytes((0xFF, 0xFF, 0xFF))
    payload += file_len.to_bytes(4, "big") + bytes(4)
    return fitpro_frame(0x1F, 0x02, payload)


def chunk_frame(seq: int, piece: bytes) -> bytes:
    seq_bytes = seq.to_bytes(2, "big")
    checksum = (sum(seq_bytes) + sum(piece)) & 0xFFFFFFFF
    return fitpro_frame(0x1F, 0x01, seq_bytes + piece + checksum.to_bytes(4, "big"))


def finish_frame(file: bytes) -> bytes:
    return fitpro_frame(0x1F, 0x03, (sum(file) & 0xFFFFFFFF).to_bytes(4, "big"))


def iter_chunks(file: bytes, chunk_size: int = CHUNK_FILE_BYTES) -> list[tuple[int, bytes]]:
    pieces = [file[index:index + chunk_size] for index in range(0, len(file), chunk_size)]
    return [(seq, piece) for seq, piece in enumerate(pieces, start=1)]


def att_pieces(frame: bytes, size: int = ATT_PIECE) -> list[bytes]:
    return [frame[index:index + size] for index in range(0, len(frame), size)] or [b""]


def parse_status(data: bytes) -> int | None:
    frame = parse_fitpro(data)
    if frame is None or frame.cmd != 0x20 or frame.sub != 0x01 or len(frame.payload) < 4:
        return None
    return int.from_bytes(frame.payload[:4], "big")


def parse_dial_size(data: bytes) -> tuple[int, int] | None:
    frame = parse_fitpro(data)
    if frame is None or frame.cmd != 0x20 or frame.sub != 0x02 or len(frame.payload) < 6:
        return None
    width = int.from_bytes(frame.payload[2:4], "big")
    height = int.from_bytes(frame.payload[4:6], "big")
    return width, height


def _status_error(status: int) -> str | None:
    if status in FATAL_STATUS:
        return FATAL_STATUS[status]
    if status < 1000 and status != 2:
        return f"status {status}"
    return None


async def _wait_status(
    queue: list[bytes],
    want: int,
    timeout: float,
    label: str,
    log: Callable[[str], None],
    cancel: Callable[[], bool] | None,
) -> None:
    def found(items: list[bytes]) -> bool | None:
        for index, raw in enumerate(items):
            status = parse_status(raw)
            if status is None:
                continue
            del items[index]
            reason = _status_error(status)
            if reason is not None:
                raise UploadError(f"BG02 {label}: {reason}.")
            if status == want:
                return True
        return None

    await _wait(queue, found, timeout, label, log, cancel)


async def write_bg02(
    link: Link,
    jpeg: bytes,
    *,
    kind: str,
    log: Callable[[str], None],
    on_progress: Callable[[int, int], None],
    cancel: Callable[[], bool] | None = None,
    ack_timeout: float = 8.0,
    chunk_size: int = CHUNK_FILE_BYTES,
    att_piece: int = ATT_PIECE,
) -> None:
    if kind != "still":
        raise UploadError("BG02 accepts a still JPEG. Animation stays on the E87 path.")
    if not jpeg.startswith(b"\xff\xd8") or not jpeg.endswith(b"\xff\xd9"):
        raise UploadError("BG02 stills are JPEG files.")
    size = jpeg_size(jpeg)
    if size is not None and size != (240, 240):
        raise UploadError(f"BG02 stills are 240×240 JPEG files. This one is {size[0]}×{size[1]}.")
    file = bg02_file(jpeg)
    chunks = iter_chunks(file, chunk_size)
    queue, off = _listen(link)
    sent = 0
    try:
        log(f"BG02 file is {len(file)} bytes ({len(jpeg)} bytes of JPEG, {len(chunks)} chunk(s)).")
        await link.write_data(PREPARE)
        await link.write_data(start_frame(len(file)))
        await _wait_status(queue, 1000, ack_timeout, "ready status 1000", log, cancel)
        for seq, piece in chunks:
            if cancel and cancel():
                raise UploadError("Write cancelled.")
            frame = chunk_frame(seq, piece)
            for part in att_pieces(frame, att_piece):
                await link.write_data(part)
            await _wait_status(queue, 1000 + seq, ack_timeout, f"chunk {seq} ack {1000 + seq}", log, cancel)
            sent += len(piece)
            on_progress(sent, len(file))
        await link.write_data(finish_frame(file))
        await _wait_status(queue, 2, ack_timeout, "finish status 2", log, cancel)
        log("BG02 upload complete.")
    finally:
        off()


async def read_dial_info(
    link: Link,
    log: Callable[[str], None],
    timeout: float = 4.0,
) -> tuple[int, int]:
    """Ask for the screen size. Sends no image and no find-device command."""
    queue, off = _listen(link)
    try:
        await link.write_data(fitpro_frame(0x20, 0x02, b""))
        deadline = time.monotonic() + timeout
        while True:
            if time.monotonic() >= deadline:
                raise UploadError("Timeout waiting for BG02 dial info.")
            for raw in list(queue):
                size = parse_dial_size(raw)
                if size is not None:
                    log(f"BG02 screen is {size[0]}×{size[1]}.")
                    return size
            await asyncio.sleep(0.02)
    finally:
        off()
