export default function requestLogger(req, res, next) {
  console.log("URL:", req.originalUrl);
  console.log("Method:", req.method);
  console.log("Body:", req.body);

  next();
}
