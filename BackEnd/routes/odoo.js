const name = require("../models/User");

router.get("/username", async (req, res) => {
  try {
    const username = await name.find();
    res.json(username);
  } catch (err) {
    res.status(500).json({ message: err.message });
  }
});
