import dynamoDB from "../config/db.js";
import {
  ScanCommand,
  GetCommand,
  UpdateCommand,
  DeleteCommand
} from "@aws-sdk/lib-dynamodb";

const USERS_TABLE = "Users";

// -----------------------------
// ✅ Get all users
// -----------------------------
export const getUsers = async (req, res) => {
  try {
    const params = new ScanCommand({ TableName: USERS_TABLE });
    const data = await dynamoDB.send(params);

    res.status(200).json(data.Items || []);
  } catch (err) {
    console.error("❌ GetUsers Error:", err);
    res.status(500).json({ error: err.message });
  }
};

// -----------------------------
// ✅ Get user by user_Id
// -----------------------------
export const getUser = async (req, res) => {
  try {
    const params = new GetCommand({
      TableName: USERS_TABLE,
      Key: { user_Id: req.params.id },
    });

    const data = await dynamoDB.send(params);

    if (!data.Item) {
      return res.status(404).json({ message: "User not found" });
    }

    res.status(200).json(data.Item);
  } catch (err) {
    console.error("❌ GetUser Error:", err);
    res.status(500).json({ error: err.message });
  }
};

// -----------------------------
// ✅ Update user
// -----------------------------
export const updateUser = async (req, res) => {
  const { name, email, role, phone } = req.body;

  try {
    const params = new UpdateCommand({
      TableName: USERS_TABLE,
      Key: { user_Id: req.params.id },
      UpdateExpression:
        "set #n = :name, email = :email, role = :role, phone = :phone, updatedAt = :updatedAt",
      ExpressionAttributeNames: { "#n": "name" },
      ExpressionAttributeValues: {
        ":name": name,
        ":email": email,
        ":role": role,
        ":phone": phone,
        ":updatedAt": new Date().toISOString(),
      },
      ReturnValues: "ALL_NEW",
    });

    const result = await dynamoDB.send(params);
    res.status(200).json({
      message: "✅ User updated successfully",
      user: result.Attributes,
    });
  } catch (err) {
    console.error("❌ UpdateUser Error:", err);
    res.status(500).json({ error: err.message });
  }
};

// -----------------------------
// ✅ Delete user
// -----------------------------
export const deleteUser = async (req, res) => {
  try {
    const params = new DeleteCommand({
      TableName: USERS_TABLE,
      Key: { user_Id: req.params.id },
    });

    await dynamoDB.send(params);
    res.status(200).json({ message: "✅ User deleted successfully" });
  } catch (err) {
    console.error("❌ DeleteUser Error:", err);
    res.status(500).json({ error: err.message });
  }
};
