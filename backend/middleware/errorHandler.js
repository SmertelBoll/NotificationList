import { AppError } from "../utils/AppError.js";

export const notFound = (req, res) => {
  res.status(404).json({ code: "common.notFound" });
};

// eslint-disable-next-line no-unused-vars
export const errorHandler = (err, req, res, next) => {
  if (err instanceof AppError) {
    return res.status(err.status).json({ code: err.code, ...(err.details && { details: err.details }) });
  }
  if (err.type === "entity.too.large") {
    return res.status(413).json({ code: "common.payloadTooLarge" });
  }
  if (err.type === "entity.parse.failed") {
    return res.status(400).json({ code: "common.invalidJson" });
  }
  console.error(err);
  res.status(500).json({ code: "common.serverError" });
};
