import dynamoDB from "../config/db.js";
import { v4 as uuidv4 } from "uuid"; // for unique IDs

const APPLICATIONS_TABLE = "Applications";

// Get all applications
export const getApplications = async (req, res) => {
  try {
    const params = { TableName: APPLICATIONS_TABLE };
    const data = await dynamoDB.scan(params).promise();
    res.status(200).json({ success: true, data: data.Items });
  } catch (err) {
    res.status(500).json({ success: false, error: err.message });
  }
};

// Get single application by ID
export const getApplication = async (req, res) => {
  const params = {
    TableName: APPLICATIONS_TABLE,
    Key: { id: req.params.id }
  };

  try {
    const result = await dynamoDB.get(params).promise();
    if (!result.Item)
      return res.status(404).json({ success: false, message: "Application not found" });
    res.status(200).json({ success: true, data: result.Item });
  } catch (err) {
    res.status(500).json({ success: false, error: err.message });
  }
};

// Create new application
export const createApplication = async (req, res) => {
  const { franchiseId, userId, status } = req.body;

  const params = {
    TableName: APPLICATIONS_TABLE,
    Item: {
      id: uuidv4(),
      franchiseId,
      userId,
      status: status || "pending",
      createdAt: new Date().toISOString()
    }
  };

  try {
    await dynamoDB.put(params).promise();
    res.status(201).json({ success: true, message: "Application created successfully" });
  } catch (err) {
    res.status(500).json({ success: false, error: err.message });
  }
};

// Update application
export const updateApplication = async (req, res) => {
  const { status } = req.body;

  const params = {
    TableName: APPLICATIONS_TABLE,
    Key: { id: req.params.id },
    UpdateExpression: "set #s = :status",
    ExpressionAttributeNames: { "#s": "status" },
    ExpressionAttributeValues: { ":status": status },
    ReturnValues: "UPDATED_NEW"
  };

  try {
    const result = await dynamoDB.update(params).promise();
    res.status(200).json({ success: true, updated: result.Attributes });
  } catch (err) {
    res.status(500).json({ success: false, error: err.message });
  }
};

// Delete application
export const deleteApplication = async (req, res) => {
  const params = {
    TableName: APPLICATIONS_TABLE,
    Key: { id: req.params.id }
  };

  try {
    await dynamoDB.delete(params).promise();
    res.status(200).json({ success: true, message: "Application deleted successfully" });
  } catch (err) {
    res.status(500).json({ success: false, error: err.message });
  }
};
