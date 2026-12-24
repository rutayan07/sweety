# Sweety: blood glucose tracker

Stack: Node, Express 5, PostgreSQL via pg (parameterised SQL only), React + Vite. ES modules.
Layout: server/ and client/, each with its own package.json.
Rules:
- user_id always comes from the auth token, never from body, query or params.
- Every readings query filters by user_id.
- Validate on the server; the client only repeats it for convenience.
- Error shape: { "errors": { "field": "message" } }
- Dates are 'YYYY-MM-DD' strings. Never use toISOString() to get today.
- Do one stage at a time. No extra libraries or features without asking.
