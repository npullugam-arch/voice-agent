# Aira AI Voice Companion

A single-project Spring Boot voice companion app that uses browser speech recognition, OpenRouter chat models, and browser speech synthesis.

## Requirements

- Java 17+
- Maven
- OpenRouter API key
- Chrome or Edge for browser Speech Recognition

## OpenRouter configuration

Set these values directly in `src/main/resources/application.properties`:

```properties
openrouter.api.key=PASTE_MY_OPENROUTER_KEY_HERE
openrouter.model=openrouter/free
```

No environment variable is required for OpenRouter. Optional Supabase PostgreSQL memory settings remain supported:

```bash
DATABASE_URL=
DATABASE_USERNAME=
DATABASE_PASSWORD=
```

## Run locally

```bash
./mvnw spring-boot:run
```

On Windows:

```bash
mvnw.cmd spring-boot:run
```

Then open:

```text
http://localhost:8080
```

## Microphone permissions

The browser will ask for microphone permission when the call is started or accepted. Speech Recognition turns the user's speech into text, and Speech Synthesis reads Aira's answer aloud.

## Security note

The OpenRouter API key is read only by the Spring Boot backend. The browser sends recognized text to `/api/chat` and never receives the API key.
