package com.example.app.domain.messageRead;

import org.apache.ibatis.annotations.*;

import com.example.app.dto.messageRead.ReadUserDTO;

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

    @Select("""
        SELECT
            u.id AS userId,
            u.username AS username
        FROM message_reads mr
        INNER JOIN users u
            ON u.id = mr.user_id
        WHERE mr.channel_id = #{channelId}
        AND (mr.last_read_seq >= #{messageId} OR EXISTS
            (SELECT FROM message_views v WHERE v.user_id=mr.user_id
             AND v.channel_id=mr.channel_id AND v.message_id=#{messageId}))
        AND EXISTS (SELECT FROM channel_members cm WHERE cm.channel_id=mr.channel_id AND cm.user_id=mr.user_id)
        AND mr.user_id != #{messageOwnerId}
    """)
    List<ReadUserDTO> findReadUsers(
            @Param("channelId") Long channelId,
            @Param("messageId") Long messageId,
            @Param("messageOwnerId") Long messageOwnerId
    );
}