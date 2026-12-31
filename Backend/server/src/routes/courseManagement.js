
const express = require("express");

const { success, error, requireRole } = require("../utils/utils");

const { authenticate } = require("../middleware/auth");

const {
  apiError,
  normalizeCourse,
  courseIdValue,
  insertCourse,
  updateCourse,
  deleteCourse,
  transaction,
  getCourse,
  getCourses,
} = require("../services/courseManagementService");

const router = express.Router();


// Add new course
router.post("/add", authenticate, requireRole("admin"), async (req, res, next) => {
  try {
    const course = normalizeCourse(req.body);

    const courseId = await transaction((connection) =>
      insertCourse(connection, course),
    );

    res.status(201).json(
      success(
        await getCourse(courseId),
        "Course created successfully",
      ),
    );
  } catch (err) {
    next(err);
  }
});


// Get all courses
router.get("/all", authenticate, requireRole("admin", "staff"), async (req, res, next) => {
  try {
    res.json(
      success(await getCourses()),
    );
  } catch (err) {
    next(err);
  }
});


// Get course by ID
router.get("/:courseId", authenticate, requireRole("admin", "staff"), async (req, res, next) => {
  try {
    const courseId = courseIdValue(req.params.courseId);

    const course = await getCourse(courseId);

    if (!course) {
      return res.status(404).json(error("Course not found"));
    }

    res.json(success(course));
  } catch (err) {
    next(err);
  }
});


// Update course
router.put("/:courseId", authenticate, requireRole("admin"), async (req, res, next) => {
  try {
    const courseId = courseIdValue(req.params.courseId);

    const existing = await getCourse(courseId);

    if (!existing) {
      return res.status(404).json(error("Course not found"));
    }

    const course = normalizeCourse(req.body);

    await transaction((connection) =>
      updateCourse(connection, courseId, course),
    );

    res.json(
      success(
        await getCourse(courseId),
        "Course updated successfully",
      ),
    );
  } catch (err) {
    next(err);
  }
});


// Delete course
router.delete("/:courseId", authenticate, requireRole("admin"), async (req, res, next) => {
  try {
    const courseId = courseIdValue(req.params.courseId);

    await transaction((connection) =>
      deleteCourse(connection, courseId),
    );

    res.json(
      success(
        { courseId },
        "Course deleted successfully",
      ),
    );
  } catch (err) {
    next(err);
  }
});


module.exports = router;
