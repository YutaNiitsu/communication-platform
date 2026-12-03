package com.example.app.domain.messageRead;

import org.apache.ibatis.annotations.*;

import java.util.List;
import java.util.Optional;

@Mapper
public interface MessageReadMapper {

    @Select("""
        SELECT
            user_id AS userId,
            channel_id AS channelId,
            last_read_message_id AS lastReadMessageId,
            created_at AS createdAt,
            updated_at AS updatedAt
        FROM message_reads
    """)
    List<MessageReadEntity> findAll();

    @Select("""
        SELECT
            user_id AS userId,
            channel_id AS channelId,
            last_read_message_id AS lastReadMessageId,
            created_at AS createdAt,
            updated_at AS updatedAt
        FROM message_reads
        WHERE user_id = #{userId}
        AND channel_id = #{channelId}
    """)
    Optional<MessageReadEntity> findByUserIdAndChannelId(
            @Param("userId") Long userId,
            @Param("channelId") Long channelId
    );

    @Select("""
        SELECT
            user_id AS userId,
            channel_id AS channelId,
            last_read_message_id AS lastReadMessageId,
            created_at AS createdAt,
            updated_at AS updatedAt
        FROM message_reads
        WHERE user_id = #{userId}
    """)
    List<MessageReadEntity> findByUserId(
            Long userId
    );

    @Insert("""
        INSERT INTO message_reads (
            user_id,
            channel_id,
            last_read_message_id
        )
        VALUES (
            #{userId},
            #{channelId},
            #{lastReadMessageId}
        )
    """)
    int insert(MessageReadEntity entity);

    @Update("""
        UPDATE message_reads
        SET
            last_read_message_id = #{lastReadMessageId},
            updated_at = CURRENT_TIMESTAMP
        WHERE user_id = #{userId}
        AND channel_id = #{channelId}
    """)
    int update(MessageReadEntity entity);

    @Delete("""
        DELETE FROM message_reads
        WHERE user_id = #{userId}
        AND channel_id = #{channelId}
    """)
    int delete(
            @Param("userId") Long userId,
            @Param("channelId") Long channelId
    );

    @Insert("""
        INSERT INTO message_reads (
            user_id,
            channel_id,
            last_read_message_id
        )
        VALUES (
            #{userId},
            #{channelId},
            #{lastReadMessageId}
        )
        ON CONFLICT (user_id, channel_id)
        DO UPDATE SET
            last_read_message_id =
                EXCLUDED.last_read_message_id,
            updated_at =
                CURRENT_TIMESTAMP
    """)
    int upsert(MessageReadEntity entity);
}