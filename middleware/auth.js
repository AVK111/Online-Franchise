import jwt from "jsonwebtoken";

// -------------------------------------------
// ✅ Protect Middleware: Verify JWT Token
// -------------------------------------------
export const protect = async (req, res, next) => {
  const authHeader = req.headers.authorization;

  if (!authHeader || !authHeader.startsWith("Bearer ")) {
    return res.status(401).json({ message: "Not authorized, no token" });
  }

  try {
    const token = authHeader.split(" ")[1];
    const decoded = jwt.verify(token, process.env.JWT_SECRET);

    // Add decoded user info (email, name) to request object
    req.user = decoded;
    next();
  } catch (error) {
    console.error("❌ Token verification failed:", error);
    return res.status(401).json({ message: "Invalid or expired token" });
  }
};

// -------------------------------------------
// ✅ Authorize Middleware (Role-Based Access)
// -------------------------------------------
// This allows access only if user has a specific role
export const authorize = (...roles) => {
  return (req, res, next) => {
    // Check if user info exists
    if (!req.user) {
      return res.status(401).json({ message: "Not authorized" });
    }

    // If roles are provided, check if user's role matches
    if (roles.length && !roles.includes(req.user.role)) {
      return res.status(403).json({
        message: `User role "${req.user.role}" is not authorized to access this route`,
      });
    }

    next();
  };
};
