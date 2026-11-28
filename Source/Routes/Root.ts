import { Router } from "express";
import { ForService, ServiceType } from "../Modules/Service";

const App = Router();

App.use(ForService(ServiceType.Public));

App.get("/", (_, res) => res.send("Tournament-SDK | Made by nzfvv and fenyx"));

App.post("/", (_, res) => res.send("Tournament-SDK | Made by nzfvv and fenyx"));

export default {
  App,
  DefaultAPI: "/",
};
