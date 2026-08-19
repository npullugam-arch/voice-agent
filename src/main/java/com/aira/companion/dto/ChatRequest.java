package com.aira.companion.dto;

import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Size;

import java.util.List;

public record ChatRequest(
        @NotBlank(message = "Message is required.")
        @Size(max = 4000, message = "Message is too long.")
        String message,
        List<ChatMessage> history
) {
}
