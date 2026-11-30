const express = require("express");
const path = require("path");
const favicon = require("serve-favicon");
const logger = require("morgan");
const cookieParser = require("cookie-parser");
const bodyParser = require("body-parser");
const config = require("./config/");
const mongoose = require("mongoose");
const cors = require("cors");
const passport = require("./config/passport");

const routes = require("./routes/index");
const userRoutes = require("./routes/user");
const authRoutes = require("./routes/auth");
const clientRoutes = require("./routes/client");
const carRoutes = require("./routes/car");
const appointmentRoutes = require("./routes/appointment");
const messageRoutes = require("./routes/message");
const inventoryRoutes = require("./routes/inventory");
const settingsRoutes = require("./routes/settings");
const productionRoutes = require("./routes/production");
const builderbotRoutes = require("./routes/builderbot");
const dashboardRoutes = require("./routes/dashboard");
const notificationRoutes = require("./routes/notification");
const serviceRoutes = require("./routes/service");
const helpersRoutes = require("./routes/helpers");
const quotationRoutes = require("./routes/quotation");
const quotationCatalogRoutes = require("./routes/quotationCatalog");

const app = express();

// view engine setup
app.set("views", path.join(__dirname, "views"));
app.set("view engine", "pug");

// uncomment after placing your favicon in /public
//app.use(favicon(path.join(__dirname, 'public', 'favicon.ico')));
app.use(logger("dev"));
app.use(bodyParser.json());
app.use(bodyParser.urlencoded({ extended: false }));
app.use(cookieParser());
app.use(express.static(path.join(__dirname, "public")));
app.use(passport.initialize());

// cors
const corsOptions = {
  origin: function (origin, callback) {
    // Allow requests with no origin (like mobile apps or curl requests)
    if (!origin) return callback(null, true);

    const allowlist = config.serverConfig.corsOrigins;
    if (allowlist.length === 0 || allowlist.includes(origin)) {
      return callback(null, true);
    }

    return callback(new Error("Not allowed by CORS"));
  },
  credentials: true,
  optionsSuccessStatus: 200 // some legacy browsers (IE11, various SmartTVs) choke on 204
};

app.use(cors(corsOptions));

// Connect to Mongoose and set connection variable
mongoose
  .connect(config.serverConfig.databaseUri)
  .then(() => console.log("Db connected successfully"))
  .catch((err) => console.error("Error connecting db: ", err));

app.use("/", routes);
app.use("/api/users", userRoutes);
app.use("/api/auth", authRoutes);
app.use("/api/clients", clientRoutes);
app.use("/api/cars", carRoutes);
app.use("/api/appointments", appointmentRoutes);
app.use("/api/messages", messageRoutes);
app.use("/api/inventory", inventoryRoutes);
app.use("/api/settings", settingsRoutes);
app.use("/api/production", productionRoutes);
app.use("/api/builderbot", builderbotRoutes);
app.use("/api/dashboard", dashboardRoutes);
app.use("/api/notifications", notificationRoutes);
app.use("/api/services", serviceRoutes);
app.use("/api/helpers", helpersRoutes);
app.use("/api/quotations", quotationRoutes);
app.use("/api/quotation-catalog", quotationCatalogRoutes);
// catch 404 and forward to error handler
app.use(function (req, res, next) {
  const err = new Error("Not Found");
  err.status = 404;
  next(err);
});

if (config.serverConfig.environment === "production") {
  // error handlers
  // development error handler
  // will print stacktrace
  if (app.get("env") === "development") {
    app.use(function (err, req, res, next) {
      res.status(err.status || 500);
      res.render("error", {
        message: err.message,
        error: err,
      });
    });
  }

  // production error handler
  // no stacktraces leaked to user
  app.use(function (err, req, res, next) {
    res.status(err.status || 500);
    res.render("error", {
      message: err.message,
      error: {},
    });
  });
}

module.exports = app;
