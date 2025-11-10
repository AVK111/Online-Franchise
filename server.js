import express from "express";
import dotenv from "dotenv";
import bcrypt from "bcryptjs";
import cors from "cors";
import path from "path";
import { fileURLToPath } from "url";
import { DynamoDBClient } from '@aws-sdk/client-dynamodb';
// NOTE: Added GetCommand here, as we look up the user by PK (userId)
import { DynamoDBDocumentClient, PutCommand, QueryCommand, GetCommand } from '@aws-sdk/lib-dynamodb'; 
import { existsSync } from 'fs';

dotenv.config();
const app = express();

app.use(cors());
app.use(express.json());

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

// AWS SDK v3 Config
// NOTE: Ensure your AWS_REGION is set in .env or EB environment
const client = new DynamoDBClient({
  region: process.env.AWS_REGION || 'ap-south-1',
});

const dynamoDB = DynamoDBDocumentClient.from(client);
const USERS_TABLE = process.env.DYNAMODB_USERS_TABLE || "Users";
const EMAIL_INDEX = "email-index"; // Your GSI name

// ============================================
// PROFILE RETRIEVAL LOGIC (MISSING ROUTE)
// ============================================

const getUserProfile = async (req, res) => {
    try {
        const { userId } = req.params;

        if (!userId) {
            return res.status(400).json({ 
                success: false, 
                error: "User ID is required" 
            });
        }

        // 🎯 FIX: Using ExpressionAttributeNames to safely project the 'role' attribute
        const params = {
            TableName: USERS_TABLE,
            Key: { userId }, // Looking up by Partition Key
            // Define aliases for reserved keywords
            ExpressionAttributeNames: {
                "#R": "role" 
            },
            // Use the alias in the ProjectionExpression
            ProjectionExpression: "userId, email, firstName, lastName, phone, #R"
        };

        const result = await dynamoDB.send(new GetCommand(params));
        const user = result.Item;

        if (!user) {
            return res.status(404).json({ 
                success: false, 
                error: "User profile not found" 
            });
        }

        res.status(200).json({
            success: true,
            message: "Profile retrieved successfully",
            // The frontend expects "userData.data" (from LoginPage.tsx)
            data: {
                ...user,
                id: user.userId // Add id for consistency with frontend interface
            }
        });

    } catch (error) {
        console.error("❌ Get Profile error:", error);
        res.status(500).json({ 
            success: false, 
            error: "Error retrieving user profile",
            details: error.message
        });
    }
};

// ============================================
// API ROUTES
// ============================================

app.get("/api/health", (req, res) => {
  res.json({ 
    status: "OK", 
    message: "Server running with AWS SDK v3",
    timestamp: new Date().toISOString()
  });
});


app.get("/api/v1/auth/profile/:userId", getUserProfile);


// Registration
app.post("/api/v1/auth/register", async (req, res) => {
  try {
    const { firstName, lastName, email, password, phone, role } = req.body;

    if (!email || !password || !firstName || !lastName) {
      return res.status(400).json({ 
        success: false, 
        error: "All fields required" 
      });
    }

   // Check if user exists using GSI
    const checkParams = {
      TableName: USERS_TABLE,
      IndexName: EMAIL_INDEX,
      KeyConditionExpression: 'email = :email',
      ExpressionAttributeValues: {
        ':email': email.toLowerCase(),
      },
    };

    const existingUsers = await dynamoDB.send(new QueryCommand(checkParams));
    
    if (existingUsers.Items && existingUsers.Items.length > 0) {
      return res.status(409).json({ 
        success: false, 
        error: 'User already exists with this email.' 
      });
    }

   // Generate unique userId
    const userId = `user_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`;

    // Hash password
    const salt = await bcrypt.genSalt(10);
    const hashedPassword = await bcrypt.hash(password, salt);

    // Create user
     const params = {
      TableName: USERS_TABLE,
      Item: {
        userId, // Partition key
        email: email.toLowerCase(), // GSI key
        firstName: firstName.trim(),
        lastName: lastName.trim(),
        password: hashedPassword,
        phone: phone || '',
        role: role || 'user',
        createdAt: new Date().toISOString(),
      },
    };

    await dynamoDB.send(new PutCommand(params));
    
    console.log(` User registered: ${email} (${userId})`);

    res.status(201).json({ 
      success: true,
      message: "User registered successfully",
      user: { 
        id: userId,
        userId, 
        firstName, 
        lastName, 
        email: email.toLowerCase(),
        phone: phone || '',
        role: role || 'user'
      }
    });
  } catch (error) {
     console.error("❌ Registration error:", error);
    res.status(500).json({ 
      success: false, 
      error: "Error registering user",
      details: error.message
    });
  }
});

// Login
app.post("/api/v1/auth/login", async (req, res) => {
  try {
    const { email, password } = req.body;

    if (!email || !password) {
      return res.status(400).json({ 
        success: false, 
        error: "Email and password required" 
      });
    }

    // Find user by email using GSI
    const queryParams = {
      TableName: USERS_TABLE,
      IndexName: EMAIL_INDEX,
      KeyConditionExpression: 'email = :email',
      ExpressionAttributeValues: {
        ':email': email.toLowerCase(),
      },
    };

    const result = await dynamoDB.send(new QueryCommand(queryParams));

    if (!result.Items || result.Items.length === 0) {
      return res.status(401).json({ 
        success: false, 
        error: "Invalid credentials" 
      });
    }

    const user = result.Items[0];

    // Compare password
    const isPasswordValid = await bcrypt.compare(password, user.password);

    if (!isPasswordValid) {
      return res.status(401).json({ 
       success: false, 
        error: "Invalid credentials" 
      });
    }

    // Remove password from response
    const { password: _, ...userWithoutPassword } = user;

    console.log(`✅ User logged in: ${email}`);

    res.status(200).json({
      success: true,
      message: "Login successful",
      user: {
        ...userWithoutPassword,
        id: user.userId, // Add id field for frontend compatibility
      },
    });
  } catch (error) {
    console.error("❌ Login error:", error);
    res.status(500).json({ 
      success: false, 
      error: "Error logging in",
      details: error.message
    });
  }
});


const frontendPath = path.join(__dirname, "frontend", "dist");

if (!existsSync(frontendPath)) {
  console.error(" WARNING: Frontend dist folder not found at:", frontendPath);
}

app.use(express.static(frontendPath, {
  maxAge: '1d',
  etag: true,
  setHeaders: (res, filepath) => {
    if (filepath.endsWith('.html')) {
      res.setHeader('Content-Type', 'text/html; charset=utf-8');
    }
  }
}));

// Catch-all route (MUST BE LAST!)
app.get("*", (req, res) => {
  const indexPath = path.join(frontendPath, "index.html");
  
  if (existsSync(indexPath)) {
    res.sendFile(indexPath);
  } else {
    res.status(404).send('Frontend not found');
  }
});

// ============================================
// START SERVER
// ============================================

const PORT = process.env.PORT || 5000;
const server = app.listen(PORT, "0.0.0.0", () => {
  console.log("=".repeat(50));
  console.log(`✅ Server running on port ${PORT}`);
  console.log(`✅ Using AWS SDK v3`);
  console.log(`✅ DynamoDB Table: ${USERS_TABLE}`);
  console.log(`✅ Email GSI: ${EMAIL_INDEX}`);
  console.log(`✅ Frontend path: ${frontendPath}`);
  console.log("=".repeat(50));
});

process.on('unhandledRejection', (err) => {
  console.error('❌ UNHANDLED REJECTION:', err);
  server.close(() => process.exit(1));
});

process.on('uncaughtException', (err) => {
  console.error('❌ UNCAUGHT EXCEPTION:', err);
  process.exit(1);
});

process.on('SIGTERM', () => {
  console.log('👋 SIGTERM received');
  server.close(() => console.log('✅ Server closed'));
});
