import sql from "../configs/db.js";

const databaseError = (res, error) => {
  console.error("User data request failed:", error.message);
  return res.status(error.statusCode || 500).json({
    success: false,
    message: error.message || "Could not load user data.",
  });
};

export const getUserCretaions = async (req, res) => {
  try {
    const creations = await sql`
      SELECT * FROM creations
      WHERE user_id = ${req.userId}
      ORDER BY created_at DESC
    `;
    return res.json({ success: true, creations });
  } catch (error) {
    return databaseError(res, error);
  }
};

export const getPublishedCreations = async (_req, res) => {
  try {
    const creations = await sql`
      SELECT * FROM creations
      WHERE publish = true
      ORDER BY created_at DESC
    `;
    return res.json({ success: true, creations });
  } catch (error) {
    return databaseError(res, error);
  }
};

export const toggleLikeCreation = async (req, res) => {
  try {
    const { id } = req.body || {};
    if (!id) {
      return res.status(400).json({ success: false, message: "Creation ID is required." });
    }

    const [creation] = await sql`SELECT * FROM creations WHERE id = ${id}`;
    if (!creation) {
      return res.status(404).json({ success: false, message: "Creation not found." });
    }

    const currentLikes = Array.isArray(creation.likes) ? creation.likes : [];
    const userId = String(req.userId);
    const alreadyLiked = currentLikes.includes(userId);
    const updatedLikes = alreadyLiked
      ? currentLikes.filter((user) => user !== userId)
      : [...currentLikes, userId];
    const message = alreadyLiked ? "Creation unliked." : "Creation liked.";
    const formattedArray = `{${updatedLikes.join(",")}}`;

    await sql`
      UPDATE creations
      SET likes = ${formattedArray}::TEXT[]
      WHERE id = ${id}
    `;
    return res.json({ success: true, message });
  } catch (error) {
    return databaseError(res, error);
  }
};
