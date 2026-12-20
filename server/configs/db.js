import { neon } from "@neondatabase/serverless";

let sqlClient;

function getSqlClient() {
  if (sqlClient) return sqlClient;

  const databaseUrl = process.env.DATABASE_URL;
  if (!databaseUrl) {
    const error = new Error(
      "DATABASE_URL is missing. Add the Neon connection string to the backend environment variables.",
    );
    error.statusCode = 503;
    throw error;
  }

  sqlClient = neon(databaseUrl);
  return sqlClient;
}

// Connect only when a query is made. A missing database setting must not
// prevent the API health check or the independent LLM service from starting.
export default function sql(strings, ...values) {
  return getSqlClient()(strings, ...values);
}
