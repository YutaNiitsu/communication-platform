package com.example.app.dto.messageRead;

import com.fasterxml.jackson.annotation.JsonProperty;

public record ChannelUnreadCountDTO(

        @JsonProperty("channel_id")
        Long channelId,

        @JsonProperty("unread_count")
        Long unreadCount,

        @JsonProperty("has_mention")
        Boolean hasMention,

        @JsonProperty("has_reply")
        Boolean hasReply

) {}