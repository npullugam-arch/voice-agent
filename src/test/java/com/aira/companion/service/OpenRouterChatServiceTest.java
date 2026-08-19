package com.aira.companion.service;

import org.junit.jupiter.api.Test;

import static org.assertj.core.api.Assertions.assertThat;

class OpenRouterChatServiceTest {

    @Test
    void removesThinkingBlocksAndKeepsOnlyReply() {
        String raw = "<think>The user is asking where I am from.</think>\n"
                + "Nenu digital world nundi vachina Aira 😄 kani ippudu nithone unna.";

        assertThat(OpenRouterChatService.sanitizeReply(raw))
                .isEqualTo("Nenu digital world nundi vachina Aira kani ippudu nithone unna.");
    }

    @Test
    void selectsExplicitFinalReplyInsteadOfAnalysis() {
        String raw = "The user is asking a repeated question.\n"
                + "Final answer: Nenu Aira ni 😄 virtual AI companion.";

        assertThat(OpenRouterChatService.sanitizeReply(raw))
                .isEqualTo("Nenu Aira ni virtual AI companion.");
    }

    @Test
    void removesAssistantLabelAndMarkdownFence() {
        assertThat(OpenRouterChatService.sanitizeReply("```text\nAira: Hii 😄 ela unnav?\n```"))
                .isEqualTo("Hii ela unnav?");
    }

    @Test
    void neverReturnsUnlabelledMetaCommentary() {
        String raw = "Okay, the user is asking what I am doing, so let me analyze it carefully.";

        assertThat(OpenRouterChatService.sanitizeReply(raw))
                .doesNotContainIgnoringCase("the user", "analyze");
    }
}
