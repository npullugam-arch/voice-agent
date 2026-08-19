package com.aira.companion;

import org.springframework.boot.SpringApplication;
import org.springframework.boot.autoconfigure.SpringBootApplication;
import org.springframework.boot.context.properties.ConfigurationPropertiesScan;

@SpringBootApplication(scanBasePackages = {"com.aira.companion", "com.voice.agent"})
@ConfigurationPropertiesScan(basePackages = {"com.aira.companion", "com.voice.agent"})
public class AiraApplication {

    public static void main(String[] args) {
        SpringApplication.run(AiraApplication.class, args);
    }
}
