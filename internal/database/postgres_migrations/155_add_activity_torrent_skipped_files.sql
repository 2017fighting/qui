-- Copyright (c) 2025-2026, s0up and the autobrr contributors.
-- SPDX-License-Identifier: GPL-2.0-or-later

-- The files one Skip small files action set to "Do not download", as the run
-- details show them. skipped_files holds the names up to a cap, the count is
-- every file the action skipped, and skipped_all_below marks a torrent whose
-- whole file list was under the threshold.
ALTER TABLE automation_activity_torrents ADD COLUMN skipped_files TEXT;
ALTER TABLE automation_activity_torrents ADD COLUMN skipped_file_count INTEGER;
ALTER TABLE automation_activity_torrents ADD COLUMN skipped_bytes BIGINT;
ALTER TABLE automation_activity_torrents ADD COLUMN skipped_all_below BOOLEAN NOT NULL DEFAULT FALSE;
