# Left Unsaid

**[Read online at leftunsaid.org](https://leftunsaid.org)**

Left Unsaid is a place to read and annotate classic literature. This repository includes the reader interface, annotation APIs and a standalone reading example.

## Explore

- `app/` contains the Next.js routes and API endpoints.
- `components/` and `public/` contain the reader interface.
- `lib/` contains source validation, annotation, authentication and activity logic.
- `db/` contains the PostgreSQL schema migrations.
- `scripts/` and `tests/` contain build tools and regression checks.

## Try the reading example

With Node.js 24 installed, run

```sh
node examples/serve-demo.mjs
```

Open [http://127.0.0.1:8080](http://127.0.0.1:8080). The example runs locally without accounts or credentials.

## About this snapshot

This is a fresh, curated code snapshot. The full literary corpus, generated search index and bulk editorial datasets are excluded. The production application build depends on those materials and will not run from this snapshot alone. The standalone example is available to explore the reading interaction.

`examples/merchant/` contains one retained source edition, its license text and a sample of the reader data. Original wording is preserved. Historical works may contain language of their time.

## Deployment and privacy

The live application uses Clerk for authentication and PostgreSQL for community data. No production credentials, reader records or private deployment history are included here. The application code is provided for inspection. No additional code license is granted by this README. Source-edition terms are included with the example.

For the live reading experience, visit [leftunsaid.org](https://leftunsaid.org).
