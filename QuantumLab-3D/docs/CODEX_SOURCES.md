# Официальные источники Codex
Проверено 2027-01-01. Ссылки developers.openai.com могут перенаправить на актуальные страницы learn.chatgpt.com.

- https://learn.chatgpt.com/docs/agent-configuration/subagents — локальные специализированные агенты, standalone TOML, поля name, description, developer_instructions; наследование модели и прав; ограничение concurrent threads. Старая настройка max_threads — алиас; используем актуальное имя max_concurrent_threads_per_session. Не используем неподтверждённое max_depth.
- https://learn.chatgpt.com/docs/config-file/config-reference — допустимые ключи проекта и настройки песочницы.
- https://learn.chatgpt.com/docs/config-file/config-basic — доверие к проекту, конфиги локального клиента.
- https://learn.chatgpt.com/docs/agent-configuration/agents-md — обнаружение файлов правил и порядок приоритета.
- https://learn.chatgpt.com/docs/environments/git-worktrees — Git worktrees для отдельных чатов, изоляция checkout, handoff.
- https://learn.chatgpt.com/docs/codex/cli — установка, вход и интерактивный CLI.
- https://learn.chatgpt.com/docs/developer-commands?surface=cli — /status, /model, /permissions, /subagents, --strict-config.
- https://help.openai.com/en/articles/11369540-using-codex-with-your-chatgpt-plan — вход через ChatGPT и использование Codex.
- https://help.openai.com/en/articles/20001625-understanding-chatgpt-and-codex-shared-usage-limits — использование лимитов.
- https://help.openai.com/en/articles/20001516-managing-usage-with-gpt-6-astra-in-chatgpt-and-codex — доступность совместных лимитов и модельные различия.

Не фиксируем точные лимиты задач/токенов и идентификатор модели, так как доступ зависит от аккаунта и времени. Синтаксис TOML проверен локальным парсером; загрузка ролей установленным на Mac клиентом проверяется владельцем по SETUP. Эта конфигурация не создаёт независимые sandbox для агентов, не запускает их автоматически и не настраивает облачные/веб-чаты.
