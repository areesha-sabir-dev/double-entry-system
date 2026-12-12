// Turns bad input (failed validation, malformed ids, duplicates) into a 400 with a
// readable message; anything else is a real server error (500).
const sendError = (res, err) => {
  if (err?.name === "ValidationError") {
    const first = Object.values(err.errors || {})[0];
    const message = first?.kind === "enum"
      ? `"${first.value}" is not a valid ${first.path}`
      : first?.name === "CastError"
        ? `${first.path} has an invalid value`
        : first?.message || "Invalid data";
    return res.status(400).json({ message });
  }
  if (err?.name === "CastError") {
    return res.status(400).json({ message: `${err.path} has an invalid value` });
  }
  if (err?.code === 11000) {
    return res.status(400).json({ message: "This already exists" });
  }
  console.error(err);
  return res.status(500).json({ message: "Server error" });
};

module.exports = { sendError };
