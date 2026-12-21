BEGIN;
-- Writers take the channel lock before allocating the message ID.
ALTER TABLE messages ADD COLUMN display_seq bigint GENERATED ALWAYS AS (id) STORED;
CREATE UNIQUE INDEX messages_display ON messages(channel_id,display_seq);
ALTER TABLE messages ADD UNIQUE(channel_id,id);
ALTER TABLE message_reads ALTER COLUMN last_read_message_id DROP NOT NULL,
 ADD COLUMN last_read_seq bigint NOT NULL DEFAULT 0,
 ADD COLUMN version bigint NOT NULL DEFAULT 0;
CREATE TABLE read_migration_issues AS
 SELECT r.* FROM message_reads r WHERE NOT EXISTS (
 SELECT FROM messages m WHERE m.channel_id=r.channel_id AND m.id=r.last_read_message_id);
UPDATE message_reads r SET last_read_seq=m.display_seq FROM messages m
 WHERE m.channel_id=r.channel_id AND m.id=r.last_read_message_id;
UPDATE message_reads SET last_read_message_id=null WHERE last_read_seq=0;
INSERT INTO message_reads(user_id,channel_id)
 SELECT user_id,channel_id FROM channel_members ON CONFLICT DO NOTHING;
CREATE TABLE message_views (
 user_id bigint, channel_id bigint, message_id bigint,
 PRIMARY KEY(user_id,channel_id,message_id),
 FOREIGN KEY(user_id,channel_id) REFERENCES message_reads ON DELETE CASCADE,
 FOREIGN KEY(channel_id,message_id) REFERENCES messages(channel_id,id) ON DELETE CASCADE
);
CREATE INDEX mentions_target ON message_mentions(mentioned_user_id,message_id);

CREATE FUNCTION read_membership() RETURNS trigger LANGUAGE plpgsql AS $$
DECLARE tail bigint;
BEGIN
 IF TG_OP='DELETE' THEN
  DELETE FROM message_views WHERE channel_id=OLD.channel_id AND user_id=OLD.user_id;
  RETURN OLD;
 END IF;
 PERFORM id FROM channels WHERE id=NEW.channel_id FOR UPDATE;
 SELECT max(id) INTO tail FROM messages WHERE channel_id=NEW.channel_id;
 INSERT INTO message_reads(user_id,channel_id,last_read_message_id,last_read_seq)
 VALUES(NEW.user_id,NEW.channel_id,tail,coalesce(tail,0))
 ON CONFLICT(user_id,channel_id) DO UPDATE SET last_read_message_id=tail,
 last_read_seq=coalesce(tail,0),version=message_reads.version+1,updated_at=now();
 RETURN NEW;
END $$;
CREATE TRIGGER read_membership AFTER INSERT OR DELETE ON channel_members
 FOR EACH ROW EXECUTE FUNCTION read_membership();

CREATE VIEW read_states AS
 SELECT r.user_id,r.channel_id,r.last_read_message_id,r.version,
 min(m.id) first_unread_id, bool_or(t.message_id IS NULL AND p.id IS NULL AND m.id IS NOT NULL) has_unread,
 bool_or(t.message_id IS NOT NULL) has_mention, bool_or(p.id IS NOT NULL) has_reply
 FROM message_reads r JOIN channel_members c USING(user_id,channel_id)
 JOIN channels ch ON ch.id=r.channel_id AND ch.status<>2
 LEFT JOIN messages m ON m.channel_id=r.channel_id AND m.display_seq>r.last_read_seq
  AND m.status<>2 AND m.user_id<>r.user_id AND NOT EXISTS
  (SELECT FROM message_views v WHERE v.channel_id=r.channel_id AND v.user_id=r.user_id AND v.message_id=m.id)
 LEFT JOIN message_mentions t ON t.message_id=m.id AND t.mentioned_user_id=r.user_id
 LEFT JOIN messages p ON p.id=m.reply_to_message_id AND p.channel_id=r.channel_id AND p.user_id=r.user_id
 GROUP BY r.user_id,r.channel_id;

-- Call with the read row locked. Advance only through the viewed prefix.
CREATE FUNCTION advance_read(u bigint,c bigint) RETURNS void LANGUAGE plpgsql AS $$
DECLARE pos bigint; gap bigint;
BEGIN
 SELECT last_read_seq INTO STRICT pos FROM message_reads WHERE user_id=u AND channel_id=c FOR UPDATE;
 SELECT min(m.id) INTO gap FROM messages m WHERE m.channel_id=c AND m.user_id<>u
  AND m.status<>2 AND m.display_seq>pos AND NOT EXISTS
  (SELECT FROM message_views WHERE user_id=u AND channel_id=c AND message_id=m.id);
 SELECT coalesce(max(m.id),pos) INTO pos FROM message_views v JOIN messages m ON m.id=v.message_id
  WHERE v.user_id=u AND v.channel_id=c AND m.status<>2 AND m.id>pos AND (gap IS NULL OR m.id<gap);
 UPDATE message_reads SET last_read_seq=pos,last_read_message_id=nullif(pos,0),
 version=version+1,updated_at=now() WHERE user_id=u AND channel_id=c;
 DELETE FROM message_views v USING messages m WHERE v.user_id=u AND v.channel_id=c
  AND v.message_id=m.id AND (m.id<=pos OR m.status=2);
END $$;
COMMIT;
