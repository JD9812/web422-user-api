const express = require("express");
const app = express();
const cors = require("cors");
const dotenv = require("dotenv");
dotenv.config();
const userService = require("./user-service.js");
const passport = require("passport");
const passportJWT = require("passport-jwt");
const jwt = require("jsonwebtoken");

const HTTP_PORT = process.env.PORT || 8080;

app.use(express.json());
app.use(cors());

const jwtOptions = {
  jwtFromRequest: passportJWT.ExtractJwt.fromAuthHeaderWithScheme("jwt"),
  secretOrKey: process.env.JWT_SECRET,
};

passport.use(
  new passportJWT.Strategy(jwtOptions, (jwtPayload, done) => {
    done(null, {
      _id: jwtPayload._id,
      userName: jwtPayload.userName,
    });
  }),
);

app.use(passport.initialize());
const requireJwt = passport.authenticate("jwt", { session: false });

let databaseConnection;

async function connectToDatabase(req, res, next) {
  try {
    if (!databaseConnection) {
      databaseConnection = userService.connect();
    }

    await databaseConnection;
  } catch (error) {
    databaseConnection = undefined;
    console.error("MongoDB connection failed:", error.message);
    return res.status(503).json({ message: "Database unavailable" });
  }

  next();
}

app.post("/api/user/register", connectToDatabase, (req, res) => {
  userService
    .checkUser(req.body)
    .then((user) => {
      const payload = {
        _id: user._id,
        userName: user.userName,
      };

      const token = jwt.sign(payload, process.env.JWT_SECRET);

      res.json({
        message: "login successful",
        token: token,
      });
    })
    .catch((msg) => {
      res.status(422).json({ message: msg });
    });
});

app.post("/api/user/login", connectToDatabase, (req, res) => {
  userService
    .checkUser(req.body)
    .then((user) => {
      res.json({ message: "login successful" });
    })
    .catch((msg) => {
      res.status(422).json({ message: msg });
    });
});

app.get("/api/user/favourites", requireJwt, connectToDatabase, (req, res) => {
  userService
    .getFavourites(req.user._id)
    .then((data) => {
      res.json(data);
    })
    .catch((msg) => {
      res.status(422).json({ error: msg });
    });
});

app.put(
  "/api/user/favourites/:id",
  requireJwt,
  connectToDatabase,
  (req, res) => {
    userService
      .addFavourite(req.user._id, req.params.id)
      .then((data) => {
        res.json(data);
      })
      .catch((msg) => {
        res.status(422).json({ error: msg });
      });
  },
);

app.delete(
  "/api/user/favourites/:id",
  requireJwt,
  connectToDatabase,
  (req, res) => {
    userService
      .removeFavourite(req.user._id, req.params.id)
      .then((data) => {
        res.json(data);
      })
      .catch((msg) => {
        res.status(422).json({ error: msg });
      });
  },
);

module.exports = app;

if (require.main === module && !process.env.VERCEL) {
  app.listen(HTTP_PORT, () => {
    console.log("API listening on: " + HTTP_PORT);
  });
}
