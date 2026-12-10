package com.example.app.service;

import jakarta.servlet.http.HttpServletRequest;
import lombok.RequiredArgsConstructor;

import com.example.app.domain.channel.ChannelMapper;
import com.example.app.domain.channel.ChannelMemberMapper;
import com.example.app.domain.message.MessageMapper;
import com.example.app.domain.messageRead.MessageReadEntity;
import com.example.app.domain.messageRead.MessageReadMapper;
import com.example.app.domain.user.UserEntity;
import com.example.app.dto.messageRead.ChannelUnreadCountDTO;
import com.example.app.dto.messageRead.MessageReadRequestDTO;
import com.example.app.dto.messageRead.MessageReadStateResponseDTO;
import com.example.app.security.AuthUtil;
import com.example.app.websocket.WebSocketEventPublisher;
import com.example.app.domain.mention.MessageMentionMapper;

import org.springframework.stereotype.Service;

import java.util.ArrayList;
import java.util.List;
import java.util.Optional;

@Service
@RequiredArgsConstructor
public class MessageReadService {

    private final MessageReadMapper messageReadMapper;

    private final MessageMapper messageMapper;

    private final ChannelMapper channelMapper;

    private final ChannelMemberMapper channelMemberMapper;

    private final AuthUtil authUtil;

    private final WebSocketEventPublisher eventPublisher;

	private final MessageMentionMapper messageMentionMapper;

    /**
     * 既読更新
     */
    public void updateReadState(
            Long channelId,
            MessageReadRequestDTO request,
            HttpServletRequest httpRequest
    ) {

        String token =
                authUtil.getTokenFromCookie(
                        httpRequest
                );

        UserEntity user =
                authUtil.getUserFromToken(
                        token
                );

        MessageReadEntity entity =
                new MessageReadEntity();

        entity.setUserId(
                user.getId()
        );

        entity.setChannelId(
                channelId
        );

        entity.setLastReadMessageId(
                request.lastReadMessageId()
        );

        messageReadMapper.upsert(
                entity
        );

        Long unreadCount =
                countUnreadMessages(
                        user.getId(),
                        channelId
                );

        eventPublisher
                .sendUnreadCountUpdated(
                        user.getId(),
                        channelId,
                        unreadCount,
                        false,
                        false
                );
    }

    /**
     * チャンネル一覧用未読件数取得
     */
    public List<ChannelUnreadCountDTO>
    getUnreadCounts(
            HttpServletRequest httpRequest
    ) {

        String token =
                authUtil.getTokenFromCookie(
                        httpRequest
                );

        UserEntity user =
                authUtil.getUserFromToken(
                        token
                );

        List<ChannelUnreadCountDTO>
                result = new ArrayList<>();

        channelMapper.findAll()
                .forEach(channel -> {

                    Long count =
                            countUnreadMessages(
                                    user.getId(),
                                    channel.getId()
                            );
					
					Long lastReadMessageId =
                    	messageReadMapper
                            .findByUserIdAndChannelId(
                                    user.getId(),
                                    channel.getId()
                            )
                            .map(
                                    MessageReadEntity::getLastReadMessageId
                            )
                            .orElse(0L);

					boolean hasMention =
						messageMentionMapper
                            .countUnreadMentions(
                                    user.getId(),
                                    channel.getId(),
                                    lastReadMessageId
                            ) > 0;

					boolean hasReply =
						messageMapper
							.countUnreadReplies(
									user.getId(),
									channel.getId(),
									lastReadMessageId
							) > 0;
						

                    result.add(
                            new ChannelUnreadCountDTO(
                                    channel.getId(),
                                    count,
                                    hasMention,
                                    hasReply
                            )
                    );
                });

        return result;
    }

    /**
     * 未読件数取得
     */
    public Long countUnreadMessages(
            Long userId,
            Long channelId
    ) {

        Optional<MessageReadEntity>
                readState =
                messageReadMapper
                        .findByUserIdAndChannelId(
                                userId,
                                channelId
                        );

        Long lastReadMessageId =
                readState
                        .map(
                                MessageReadEntity::getLastReadMessageId
                        )
                        .orElse(0L);

        return messageMapper
                .countUnreadMessages(
                        channelId,
                        userId,
                        lastReadMessageId
                );
    }

	
    public void notifyUnreadCount(
        Long channelId,
        Long senderUserId,
        List<Long> mentionedUserIds,
        Long replyToMessageUserId
	) {

		List<Long> memberIds =
			channelMemberMapper
					.findUserIdsByChannelId(
							channelId
					);

		for (Long userId : memberIds) {

			if (userId.equals(
					senderUserId
			)) {
			continue;
			}

			Long unreadCount =
					countUnreadMessages(
							userId,
							channelId
					);

			boolean hasMention =
					mentionedUserIds != null
					&&
					mentionedUserIds.contains(
							userId
					);

			boolean hasReply =
					replyToMessageUserId != null
					&&
					replyToMessageUserId.equals(
							userId
					);

			eventPublisher
					.sendUnreadCountUpdated(
							userId,
							channelId,
							unreadCount,
							hasMention,
							hasReply
					);
		}
	}

    public MessageReadStateResponseDTO
        getReadState(
                Long channelId,
                HttpServletRequest httpRequest
        ) {

        String token =
                authUtil.getTokenFromCookie(
                        httpRequest
                );

        UserEntity user =
                authUtil.getUserFromToken(
                        token
                );

        Optional<MessageReadEntity>
                readState =
                messageReadMapper
                        .findByUserIdAndChannelId(
                                user.getId(),
                                channelId
                        );

        Long lastReadMessageId =
                readState
                        .map(
                                MessageReadEntity::getLastReadMessageId
                        )
                        .orElse(0L);

        return new MessageReadStateResponseDTO(
                channelId,
                lastReadMessageId
        );
    }
}