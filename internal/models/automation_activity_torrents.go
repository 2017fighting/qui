// Copyright (c) 2025-2026, s0up and the autobrr contributors.
// SPDX-License-Identifier: GPL-2.0-or-later

package models

import (
	"context"
	"database/sql"
	"fmt"
	"slices"

	"github.com/autobrr/qui/internal/dbinterface"
)

const activityTorrentInsertChunk = 200

type ActivityTorrent struct {
	Hash             string   `json:"hash"`
	Name             string   `json:"name"`
	TrackerDomain    string   `json:"trackerDomain,omitempty"`
	TagsAdded        []string `json:"tagsAdded,omitempty"`
	TagsRemoved      []string `json:"tagsRemoved,omitempty"`
	Category         string   `json:"category,omitempty"`
	MovePath         string   `json:"movePath,omitempty"`
	Size             *int64   `json:"size,omitempty"`
	Ratio            *float64 `json:"ratio,omitempty"`
	AddedOn          *int64   `json:"addedOn,omitempty"`
	UploadLimitKiB   *int64   `json:"uploadLimitKiB,omitempty"`
	DownloadLimitKiB *int64   `json:"downloadLimitKiB,omitempty"`
	RatioLimit       *float64 `json:"ratioLimit,omitempty"`
	SeedingMinutes   *int64   `json:"seedingMinutes,omitempty"`

	SkippedFiles     []string `json:"skippedFiles,omitempty"`
	SkippedFileCount int      `json:"skippedFileCount,omitempty"`
	SkippedBytes     int64    `json:"skippedBytes,omitempty"`
	SkippedAllBelow  bool     `json:"skippedAllBelow,omitempty"`
}

type ActivityTorrentPage struct {
	Total int               `json:"total"`
	Items []ActivityTorrent `json:"items"`
}

type ActivityWithTorrents struct {
	Activity *AutomationActivity
	Torrents []ActivityTorrent
}

func insertActivityTorrents(ctx context.Context, tx dbinterface.TxQuerier, activityID int, torrents []ActivityTorrent) error {
	const columns = 20
	index := 0
	for chunk := range slices.Chunk(torrents, activityTorrentInsertChunk) {
		query := dbinterface.BuildQueryWithPlaceholders(`
			INSERT INTO automation_activity_torrents
				(activity_id, item_index, hash, name, tracker_domain, tags_added, tags_removed, category, move_path,
				size, ratio, added_on, upload_limit_kib, download_limit_kib, ratio_limit, seeding_minutes,
				skipped_files, skipped_file_count, skipped_bytes, skipped_all_below)
			VALUES %s
		`, columns, len(chunk))
		args := make([]any, 0, columns*len(chunk))
		for _, torrent := range chunk {
			tagsAdded, err := marshalTags(torrent.TagsAdded)
			if err != nil {
				return fmt.Errorf("encode activity torrent tags: %w", err)
			}
			tagsRemoved, err := marshalTags(torrent.TagsRemoved)
			if err != nil {
				return fmt.Errorf("encode activity torrent tags: %w", err)
			}
			skippedFiles, err := marshalTags(torrent.SkippedFiles)
			if err != nil {
				return fmt.Errorf("encode activity torrent skipped files: %w", err)
			}
			args = append(args, activityID, index, torrent.Hash, torrent.Name, torrent.TrackerDomain, tagsAdded, tagsRemoved,
				torrent.Category, torrent.MovePath, torrent.Size, torrent.Ratio, torrent.AddedOn, torrent.UploadLimitKiB,
				torrent.DownloadLimitKiB, torrent.RatioLimit, torrent.SeedingMinutes,
				skippedFiles, torrent.SkippedFileCount, torrent.SkippedBytes, torrent.SkippedAllBelow)
			index++
		}
		if _, err := tx.ExecContext(ctx, query, args...); err != nil {
			return fmt.Errorf("store activity torrents: %w", err)
		}
	}
	return nil
}

func (s *AutomationActivityStore) ListTorrents(ctx context.Context, instanceID int, activityID int, limit int, offset int) (ActivityTorrentPage, error) {
	page := ActivityTorrentPage{Items: []ActivityTorrent{}}
	if err := s.db.QueryRowContext(ctx, `
		SELECT COUNT(*)
		FROM automation_activity_torrents t
		JOIN automation_activity a ON a.id = t.activity_id
		WHERE t.activity_id = ? AND a.instance_id = ?
	`, activityID, instanceID).Scan(&page.Total); err != nil {
		return page, fmt.Errorf("count activity torrents: %w", err)
	}
	if offset >= page.Total {
		return page, nil
	}

	rows, err := s.db.QueryContext(ctx, `
		SELECT t.hash, t.name, t.tracker_domain, t.tags_added, t.tags_removed, t.category, t.move_path,
			t.size, t.ratio, t.added_on, t.upload_limit_kib, t.download_limit_kib, t.ratio_limit, t.seeding_minutes,
			t.skipped_files, t.skipped_file_count, t.skipped_bytes, t.skipped_all_below
		FROM automation_activity_torrents t
		JOIN automation_activity a ON a.id = t.activity_id
		WHERE t.activity_id = ? AND a.instance_id = ?
		ORDER BY t.item_index
		LIMIT ? OFFSET ?
	`, activityID, instanceID, limit, offset)
	if err != nil {
		return page, fmt.Errorf("list activity torrents: %w", err)
	}
	defer rows.Close()

	for rows.Next() {
		torrent, err := scanActivityTorrent(rows)
		if err != nil {
			return page, err
		}
		page.Items = append(page.Items, torrent)
	}
	if err := rows.Err(); err != nil {
		return page, fmt.Errorf("list activity torrents: %w", err)
	}
	return page, nil
}

func scanActivityTorrent(rows *sql.Rows) (ActivityTorrent, error) {
	var torrent ActivityTorrent
	var tagsAdded, tagsRemoved, skippedFiles sql.NullString
	var size, addedOn, uploadLimit, downloadLimit, seedingMinutes, skippedFileCount, skippedBytes sql.Null[int64]
	var ratio, ratioLimit sql.Null[float64]
	var skippedAllBelow sql.Null[bool]
	if err := rows.Scan(&torrent.Hash, &torrent.Name, &torrent.TrackerDomain, &tagsAdded, &tagsRemoved, &torrent.Category,
		&torrent.MovePath, &size, &ratio, &addedOn, &uploadLimit, &downloadLimit, &ratioLimit, &seedingMinutes,
		&skippedFiles, &skippedFileCount, &skippedBytes, &skippedAllBelow); err != nil {
		return torrent, fmt.Errorf("scan activity torrent: %w", err)
	}
	var err error
	if torrent.TagsAdded, err = unmarshalTags(tagsAdded); err != nil {
		return torrent, fmt.Errorf("read activity torrent tags: %w", err)
	}
	if torrent.TagsRemoved, err = unmarshalTags(tagsRemoved); err != nil {
		return torrent, fmt.Errorf("read activity torrent tags: %w", err)
	}
	if torrent.SkippedFiles, err = unmarshalTags(skippedFiles); err != nil {
		return torrent, fmt.Errorf("read activity torrent skipped files: %w", err)
	}
	torrent.Size = nullValue(size)
	torrent.Ratio = nullValue(ratio)
	torrent.AddedOn = nullValue(addedOn)
	torrent.UploadLimitKiB = nullValue(uploadLimit)
	torrent.DownloadLimitKiB = nullValue(downloadLimit)
	torrent.RatioLimit = nullValue(ratioLimit)
	torrent.SeedingMinutes = nullValue(seedingMinutes)
	if count := nullValue(skippedFileCount); count != nil {
		torrent.SkippedFileCount = int(*count)
	}
	if skipped := nullValue(skippedBytes); skipped != nil {
		torrent.SkippedBytes = *skipped
	}
	if skippedAllBelow.Valid {
		torrent.SkippedAllBelow = skippedAllBelow.V
	}
	return torrent, nil
}

func nullValue[T any](column sql.Null[T]) *T {
	if !column.Valid {
		return nil
	}
	return &column.V
}
