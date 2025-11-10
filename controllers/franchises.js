import dynamoDB from "../config/db.js";
import {
  ScanCommand,
  GetCommand,
  PutCommand,
  UpdateCommand,
  DeleteCommand,
} from "@aws-sdk/lib-dynamodb";

const FRANCHISES_TABLE = "Franchises";

// -----------------------------
// ✅ Get all franchises
// -----------------------------
export const getFranchises = async (req, res) => {
  try {
    const params = new ScanCommand({ TableName: FRANCHISES_TABLE });
    const data = await dynamoDB.send(params);

    res.status(200).json({
      success: true,
      count: data.Items?.length || 0,
      data: data.Items || [],
    });
  } catch (error) {
    console.error("❌ GetFranchises Error:", error);
    res.status(500).json({ success: false, error: error.message });
  }
};

// -----------------------------
// ✅ Get single franchise
// -----------------------------
export const getFranchise = async (req, res) => {
  try {
    const params = new GetCommand({
      TableName: FRANCHISES_TABLE,
      Key: { franchise_Id: req.params.id },
    });

    const result = await dynamoDB.send(params);

    if (!result.Item) {
      return res.status(404).json({
        success: false,
        message: "Franchise not found",
      });
    }

    res.status(200).json({
      success: true,
      data: result.Item,
    });
  } catch (error) {
    console.error("❌ GetFranchise Error:", error);
    res.status(500).json({ success: false, error: error.message });
  }
};

// -----------------------------
// ✅ Create new franchise
// -----------------------------
export const createFranchise = async (req, res) => {
  try {
    const franchise_Id = `franchise_${Date.now()}_${Math.random()
      .toString(36)
      .substring(2, 8)}`;

    const { name, description, category, location, user_Id } = req.body;

    if (!name || !description) {
      return res
        .status(400)
        .json({ success: false, message: "Name and description are required" });
    }

    const params = new PutCommand({
      TableName: FRANCHISES_TABLE,
      Item: {
        franchise_Id,
        name,
        description,
        category: category || "General",
        location: location || "N/A",
        user_Id: user_Id || "unknown",
        createdAt: new Date().toISOString(),
        updatedAt: new Date().toISOString(),
      },
    });

    await dynamoDB.send(params);

    res.status(201).json({
      success: true,
      message: "✅ Franchise created successfully",
      data: { franchise_Id, name, description, category, location, user_Id },
    });
  } catch (error) {
    console.error("❌ CreateFranchise Error:", error);
    res.status(500).json({ success: false, error: error.message });
  }
};

// -----------------------------
// ✅ Update franchise
// -----------------------------
export const updateFranchise = async (req, res) => {
  const { name, description, category, location } = req.body;

  try {
    const params = new UpdateCommand({
      TableName: FRANCHISES_TABLE,
      Key: { franchise_Id: req.params.id },
      UpdateExpression:
        "set #n = :name, description = :desc, category = :cat, location = :loc, updatedAt = :updatedAt",
      ExpressionAttributeNames: { "#n": "name" },
      ExpressionAttributeValues: {
        ":name": name,
        ":desc": description,
        ":cat": category,
        ":loc": location,
        ":updatedAt": new Date().toISOString(),
      },
      ReturnValues: "ALL_NEW",
    });

    const result = await dynamoDB.send(params);

    res.status(200).json({
      success: true,
      message: "✅ Franchise updated successfully",
      data: result.Attributes,
    });
  } catch (error) {
    console.error("❌ UpdateFranchise Error:", error);
    res.status(500).json({ success: false, error: error.message });
  }
};

// -----------------------------
// ✅ Delete franchise
// -----------------------------
export const deleteFranchise = async (req, res) => {
  try {
    const params = new DeleteCommand({
      TableName: FRANCHISES_TABLE,
      Key: { franchise_Id: req.params.id },
    });

    await dynamoDB.send(params);

    res.status(200).json({
      success: true,
      message: "✅ Franchise deleted successfully",
    });
  } catch (error) {
    console.error("❌ DeleteFranchise Error:", error);
    res.status(500).json({ success: false, error: error.message });
  }
};
