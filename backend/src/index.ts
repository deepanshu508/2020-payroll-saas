import { createApp } from "./app";
import { config } from "./config";

const app = createApp();

app.listen(config.port, () => {
  console.log(`2020 HRMS API listening on http://localhost:${config.port}`);
  console.log(`API domain: ${config.apiDomain}`);
});
