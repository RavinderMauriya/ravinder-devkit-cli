export default function requestLogger(req, _res, next) {
  console.log("URL:", req.originalUrl);
  console.log("Method:", req.method);
  console.log("Body:", req.body);

  next();
}
