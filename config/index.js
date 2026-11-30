let dotenv = require("dotenv").config();

const environment = process.env.NODE_ENV || "production";
const secret = process.env.SECRET_KEY;

if (!secret && environment === "production") {
  throw new Error("SECRET_KEY environment variable is required in production");
}

const corsOrigins = process.env.CORS_ORIGINS
  ? process.env.CORS_ORIGINS.split(",").map((origin) => origin.trim()).filter(Boolean)
  : [];

exports.serverConfig = {
  databaseUri: process.env.DATABASE_URI,
  port: process.env.PORT || 3008,
  secret: secret || "dev-only-insecure-secret-key",
  environment,
  builderbotApi: process.env.BUILDERBOT_API,
  corsOrigins,
};
