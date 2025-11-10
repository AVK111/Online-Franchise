import jwt from "jsonwebtoken";
import bcrypt from "bcryptjs";
// 🎯 NOTE: Added QueryCommand here
import { GetCommand, PutCommand, QueryCommand } from "@aws-sdk/lib-dynamodb"; 
import dynamoDB from "../config/db.js";
import { v4 as uuidv4 } from "uuid";

// --- Configuration Constants ---
const USERS_TABLE = "Users";
const EMAIL_GSI_NAME = "email-index"; 
// -------------------------------

//   Helper: Generate JWT Token
const generateToken = (user) => {
  return jwt.sign(
    { email: user.email, name: user.name, userId: user.userId, role: user.role },
    process.env.JWT_SECRET,
    { expiresIn: process.env.JWT_EXPIRE || "1h" }
  );
};

// ---------------------------------------------
// ✅ Register User
// ---------------------------------------------
export const register = async (req, res) => {
  const { email, password, name, role } = req.body;

  if (!email || !password || !name) {
    return res.status(400).json({ message: "All fields are required" });
  }

  try {
    // 🚀 FIX: Use QueryCommand on the GSI to check for existing email (since userId is PK)
    const existingUser = await dynamoDB.send(
      new QueryCommand({ 
        TableName: USERS_TABLE, 
        IndexName: EMAIL_GSI_NAME, // Query the GSI partition key 'email'
        KeyConditionExpression: 'email = :email',
        ExpressionAttributeValues: { 
          ':email': email,
        },
        Limit: 1, 
      })
    );

    // Check if the query returned any items
    if (existingUser.Items && existingUser.Items.length > 0) {
      return res.status(400).json({ message: "User already exists" });
    }

    // Hash password
    const hashedPassword = await bcrypt.hash(password, 10);

    // ✅ Create new user object
    const newUser = {
      userId: uuidv4(), // The table's Partition Key (PK)
      email,
      name,
      password: hashedPassword,
      role: role || "user",
    };

    // Save user - PutCommand uses the primary key (userId) implicitly
    await dynamoDB.send(
      new PutCommand({
        TableName: USERS_TABLE,
        Item: newUser,
      })
    );

    res.status(201).json({
      success: true,
      message: "✅ User registered successfully",
      user: {
        userId: newUser.userId,
        email: newUser.email,
        name: newUser.name,
        role: newUser.role,
      },
    });
  } catch (error) {
    console.error("❌ Register error:", error);
    // Log contains sensitive DynamoDB ValidationException. Send generic message.
    res.status(500).json({ error: "Error registering user" }); 
  }
};

// ---------------------------------------------
// ✅ Login User
// ---------------------------------------------
export const login = async (req, res) => {
  const { email, password } = req.body;

  if (!email || !password) {
    return res.status(400).json({ message: "Email and password are required" });
  }

  try {
    // 🚀 FIX: Use QueryCommand on the GSI to find the user by email for login
    const result = await dynamoDB.send(
      new QueryCommand({ 
        TableName: USERS_TABLE, 
        IndexName: EMAIL_GSI_NAME, 
        KeyConditionExpression: 'email = :email',
        ExpressionAttributeValues: { 
          ':email': email,
        },
        Limit: 1, 
      })
    );

    const user = result.Items[0]; // Query returns an array, take the first item

    if (!user) {
      return res.status(404).json({ message: "User not found" });
    }
    
    const isMatch = await bcrypt.compare(password, user.password);
    if (!isMatch) {
      return res.status(401).json({ message: "Invalid credentials" });
    }

    const token = generateToken(user);

    res.status(200).json({
      success: true,
      message: "✅ Login successful",
      token,
      user: {
        userId: user.userId,
        email: user.email,
        name: user.name,
        role: user.role,
      },
    });
  } catch (error) {
    console.error("❌ Login error:", error);
    res.status(500).json({ error: "Error logging in" });
  }
};

// ---------------------------------------------
// ✅ Logout
// ---------------------------------------------
export const logout = async (req, res) => {
  try {
    res.status(200).json({ success: true, message: "✅ Logged out successfully" });
  } catch (error) {
    console.error("❌ Logout error:", error);
    res.status(500).json({ error: error.message });
  }
};

// ---------------------------------------------
// ✅ Get Logged-in User
// ---------------------------------------------
export const getMe = async (req, res) => {
  try {
    if (!req.user || !req.user.email) {
      return res.status(401).json({ message: "Not authorized" });
    }

    // Use QueryCommand on GSI for finding user by email
    const result = await dynamoDB.send(
      new QueryCommand({
        TableName: USERS_TABLE,
        IndexName: EMAIL_GSI_NAME, 
        KeyConditionExpression: 'email = :email',
        ExpressionAttributeValues: { 
          ':email': req.user.email,
        },
      })
    );

    const user = result.Items[0]; 

    if (!user) {
      return res.status(404).json({ message: "User not found" });
    }

    res.status(200).json({
      success: true,
      user: {
        userId: user.userId,
        email: user.email,
        name: user.name,
        role: user.role,
     },
    });
  } catch (error) {
    console.error("❌ GetMe error:", error);
    res.status(500).json({ error: error.message });
  }
};