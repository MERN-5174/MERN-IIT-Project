-- ============================================================
-- Sunbeam Course Management - Realistic Sample Data
-- Target database: sunbeam_course_management
--
-- IMPORTANT:
-- 1. Run this script on a fresh/empty database (or review IDs first).
-- 2. The password values below are placeholders, NOT bcrypt hashes.
--    Replace them with bcrypt hashes before testing login.
-- 3. Sample password intended for all sample accounts: Sunbeam@123
-- ============================================================

USE sunbeam_course_management;

SET FOREIGN_KEY_CHECKS = 0;

-- Clear sample records only when re-running against the same sample IDs.
-- Remove these DELETE statements if you want to preserve existing data.
DELETE FROM weekly_schedule_daily WHERE weekly_schedule_id IN (1, 2);
DELETE FROM teaching_logs WHERE log_id BETWEEN 1 AND 6;
DELETE FROM schedule_staff WHERE schedule_id BETWEEN 1001 AND 1012;
DELETE FROM weekly_schedules WHERE weekly_schedule_id IN (1, 2);
DELETE FROM schedules WHERE schedule_id BETWEEN 1001 AND 1012;
DELETE FROM modules WHERE module_id BETWEEN 1 AND 9;
DELETE FROM courses WHERE course_id BETWEEN 1 AND 3;
DELETE FROM users WHERE user_id BETWEEN 1 AND 6;

SET FOREIGN_KEY_CHECKS = 1;

-- ------------------------------------------------------------
-- 1. USERS
-- ------------------------------------------------------------
INSERT INTO users
(user_id, name, email, password, phone, designation, role, status)
VALUES
(1, 'Amit Kulkarni', 'amit.kulkarni@sunbeam.edu.in', '$2b$10$jI8mPzgMz/C2V/GHuDrgd.AwR1eEyQ2gAUr8oovDZ5Vi3Qr04pJKS', '9876543210', 'Course Administrator', 'admin', 'active'),
(2, 'Priya Deshmukh', 'priya.deshmukh@sunbeam.edu.in', '$2b$10$jI8mPzgMz/C2V/GHuDrgd.AwR1eEyQ2gAUr8oovDZ5Vi3Qr04pJKS', '9876543211', 'Senior Technical Trainer', 'staff', 'active'),
(3, 'Rahul Patil', 'rahul.patil@sunbeam.edu.in', '$2b$10$jI8mPzgMz/C2V/GHuDrgd.AwR1eEyQ2gAUr8oovDZ5Vi3Qr04pJKS', '9876543212', 'Full Stack Development Trainer', 'staff', 'active'),
(4, 'Sneha Joshi', 'sneha.joshi@sunbeam.edu.in', '$2b$10$jI8mPzgMz/C2V/GHuDrgd.AwR1eEyQ2gAUr8oovDZ5Vi3Qr04pJKS', '9876543213', 'Database and Python Trainer', 'staff', 'active'),
(5, 'Nikhil Shah', 'nikhil.shah@sunbeam.edu.in', '$2b$10$jI8mPzgMz/C2V/GHuDrgd.AwR1eEyQ2gAUr8oovDZ5Vi3Qr04pJKS', '9876543214', 'Cloud and DevOps Trainer', 'staff', 'active'),
(6, 'Kavita More', 'kavita.more@sunbeam.edu.in', '$2b$10$jI8mPzgMz/C2V/GHuDrgd.AwR1eEyQ2gAUr8oovDZ5Vi3Qr04pJKS', '9876543215', 'Visiting Faculty', 'staff', 'inactive');

-- ------------------------------------------------------------
-- 2. COURSES
-- ------------------------------------------------------------
INSERT INTO courses
(course_id, course_name, description, start_date, end_date, total_planned_hours, status)
VALUES
(1, 'Full Stack Web Development', 'Industry-oriented training covering frontend development, backend APIs, databases, testing and deployment.', '2026-10-05', '2027-02-27', 240.00, 'active'),
(2, 'Python and Data Analytics', 'Practical Python programming, data manipulation, visualization and introductory machine learning.', '2026-11-02', '2027-03-13', 180.00, 'active'),
(3, 'Cloud Computing and DevOps', 'Fundamentals of cloud platforms, Linux, version control, CI/CD pipelines, containers and deployment practices.', '2027-01-04', '2027-04-30', 160.00, 'planned');

-- ------------------------------------------------------------
-- 3. MODULES
-- ------------------------------------------------------------
INSERT INTO modules
(module_id, course_id, module_name, description, planned_hours, status)
VALUES
(1, 1, 'Web Fundamentals and JavaScript', 'HTML5, CSS3, responsive layouts, JavaScript fundamentals, DOM and browser APIs.', 40.00, 'completed'),
(2, 1, 'React Application Development', 'React components, props, state, hooks, routing, forms and API integration.', 55.00, 'active'),
(3, 1, 'Node.js and Express APIs', 'REST API development, middleware, validation, authentication and error handling.', 50.00, 'planned'),
(4, 1, 'Database Design and MySQL', 'Relational modelling, SQL queries, joins, constraints, indexing and transactions.', 35.00, 'planned'),
(5, 1, 'Testing and Deployment', 'API testing, environment configuration, Git workflows and application deployment.', 30.00, 'planned'),
(6, 2, 'Python Programming', 'Core Python, functions, modules, file handling, exceptions and object-oriented programming.', 40.00, 'completed'),
(7, 2, 'Data Analysis with Pandas', 'Data cleaning, transformation, aggregation and exploratory data analysis using Pandas.', 45.00, 'active'),
(8, 2, 'Data Visualization and ML Basics', 'Matplotlib, Seaborn, feature preparation and introductory supervised learning.', 55.00, 'planned'),
(9, 3, 'Linux, Git and Cloud Foundations', 'Linux command line, Git, cloud concepts, virtual machines and basic networking.', 40.00, 'planned');

-- ------------------------------------------------------------
-- 4. SCHEDULES
-- ------------------------------------------------------------
INSERT INTO schedules
(schedule_id, course_id, module_id, staff_id, schedule_date, start_time, end_time,
 session_type, topic, status, created_by)
VALUES
(1001, 1, 1, 3, '2026-12-14', '09:30:00', '11:30:00', 'lecture', 'JavaScript ES6 features and scope', 'completed', 1),
(1002, 1, 1, 3, '2026-12-15', '09:30:00', '12:30:00', 'practical', 'DOM manipulation and event handling', 'completed', 1),
(1003, 1, 2, 2, '2026-12-21', '10:00:00', '12:00:00', 'lecture', 'React component lifecycle and hooks', 'completed', 1),
(1004, 1, 2, 2, '2026-12-22', '10:00:00', '13:00:00', 'practical', 'Building reusable React components', 'completed', 1),
(1005, 1, 2, 2, '2026-12-29', '10:00:00', '12:00:00', 'lecture', 'React Router and nested routes', 'scheduled', 1),
(1006, 1, 2, 3, '2026-12-30', '10:00:00', '13:00:00', 'practical', 'Integrating React with REST APIs', 'scheduled', 1),
(1007, 2, 6, 4, '2026-12-16', '13:30:00', '15:30:00', 'lecture', 'Python functions and modules', 'completed', 1),
(1008, 2, 7, 4, '2026-12-23', '13:30:00', '16:30:00', 'practical', 'Data cleaning with Pandas', 'completed', 1),
(1009, 2, 7, 4, '2026-12-29', '13:30:00', '15:30:00', 'lecture', 'DataFrames, indexing and filtering', 'scheduled', 1),
(1010, 2, 7, 4, '2026-12-31', '13:30:00', '16:30:00', 'practical', 'Grouping and aggregation in Pandas', 'scheduled', 1),
(1011, 3, 9, 5, '2027-01-06', '09:30:00', '11:30:00', 'lecture', 'Linux essentials for developers', 'scheduled', 1),
(1012, 3, 9, 5, '2027-01-08', '09:30:00', '12:30:00', 'practical', 'Git branching and collaborative workflows', 'scheduled', 1);

-- ------------------------------------------------------------
-- 5. SCHEDULE STAFF ASSIGNMENTS
-- ------------------------------------------------------------
INSERT INTO schedule_staff (schedule_id, staff_id)
VALUES
(1001, 3), (1002, 3),
(1003, 2), (1004, 2),
(1005, 2), (1006, 3),
(1007, 4), (1008, 4),
(1009, 4), (1010, 4),
(1011, 5), (1012, 5);

-- ------------------------------------------------------------
-- 6. TEACHING LOGS
-- ------------------------------------------------------------
INSERT INTO teaching_logs
(log_id, schedule_id, staff_id, topics_covered, actual_start_time, actual_end_time,
 hours_completed, remarks, status, reviewed_by, rejection_reason, reviewed_at)
VALUES
(1, 1001, 3, 'Covered let, const, arrow functions, template literals and lexical scope. Students completed short coding exercises.', '09:32:00', '11:28:00', 1.93, 'Session completed as planned. Additional examples were shared.', 'approved', 1, NULL, '2026-12-14 12:00:00'),
(2, 1002, 3, 'Demonstrated DOM selection, event listeners, form validation and dynamic content updates.', '09:35:00', '12:25:00', 2.83, 'Practical exercises completed by most students.', 'approved', 1, NULL, '2026-12-15 13:00:00'),
(3, 1003, 2, 'Explained functional components, useState, useEffect and component re-rendering.', '10:00:00', '11:55:00', 1.92, 'Students practised state updates and effect cleanup.', 'approved', 1, NULL, '2026-12-21 13:00:00'),
(4, 1004, 2, 'Built reusable form, navigation and card components. Discussed props and component composition.', '10:05:00', '12:55:00', 2.83, 'Practical work submitted for review.', 'pending', NULL, NULL, NULL),
(5, 1007, 4, 'Covered defining functions, positional and keyword arguments, modules and imports.', '13:32:00', '15:25:00', 1.88, 'Included practice problems based on real datasets.', 'approved', 1, NULL, '2026-12-17 10:00:00'),
(6, 1008, 4, 'Introduced Series and DataFrame, handled missing values and performed basic data type conversions.', '13:35:00', '16:25:00', 2.83, 'A sample CSV dataset was used for hands-on practice.', 'rejected', 1, 'Please add the specific exercises completed and clarify the time spent on the final activity.', '2026-12-24 11:30:00');

-- ------------------------------------------------------------
-- 7. WEEKLY SCHEDULE PLANS
-- ------------------------------------------------------------
INSERT INTO weekly_schedules
(weekly_schedule_id, course_id, module_id, start_date, end_date,
 working_days, sessions, created_by)
VALUES
(1, 1, 2, '2026-12-28', '2027-01-02',
 JSON_ARRAY('Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'),
 JSON_ARRAY(
   JSON_OBJECT('day', 'Monday', 'topic', 'React component revision', 'startTime', '10:00', 'endTime', '12:00', 'staffId', 2),
   JSON_OBJECT('day', 'Tuesday', 'topic', 'React Router and nested routes', 'startTime', '10:00', 'endTime', '12:00', 'staffId', 2),
   JSON_OBJECT('day', 'Wednesday', 'topic', 'REST API integration practical', 'startTime', '10:00', 'endTime', '13:00', 'staffId', 3),
   JSON_OBJECT('day', 'Thursday', 'topic', 'Forms and validation', 'startTime', '10:00', 'endTime', '12:00', 'staffId', 2),
   JSON_OBJECT('day', 'Friday', 'topic', 'Mini project development', 'startTime', '10:00', 'endTime', '13:00', 'staffId', 3),
   JSON_OBJECT('day', 'Saturday', 'topic', 'Doubt solving and assessment', 'startTime', '09:30', 'endTime', '11:30', 'staffId', 2)
 ),
 1),
(2, 2, 7, '2026-12-28', '2027-01-02',
 JSON_ARRAY('Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday'),
 JSON_ARRAY(
   JSON_OBJECT('day', 'Monday', 'topic', 'DataFrame indexing and filtering', 'startTime', '13:30', 'endTime', '15:30', 'staffId', 4),
   JSON_OBJECT('day', 'Tuesday', 'topic', 'GroupBy and aggregation', 'startTime', '13:30', 'endTime', '16:30', 'staffId', 4),
   JSON_OBJECT('day', 'Wednesday', 'topic', 'Merging and joining datasets', 'startTime', '13:30', 'endTime', '15:30', 'staffId', 4),
   JSON_OBJECT('day', 'Thursday', 'topic', 'Data cleaning assignment', 'startTime', '13:30', 'endTime', '16:30', 'staffId', 4),
   JSON_OBJECT('day', 'Friday', 'topic', 'Exploratory data analysis', 'startTime', '13:30', 'endTime', '15:30', 'staffId', 4)
 ),
 1);

-- Link generated daily schedules to their weekly plans.
INSERT INTO weekly_schedule_daily (weekly_schedule_id, schedule_id)
VALUES
(1, 1005),
(1, 1006),
(2, 1009),
(2, 1010);

-- ------------------------------------------------------------
-- 8. QUICK VERIFICATION QUERIES
-- ------------------------------------------------------------
SELECT user_id, name, email, role, status FROM users ORDER BY user_id;
SELECT course_id, course_name, status, total_planned_hours FROM courses ORDER BY course_id;
SELECT module_id, course_id, module_name, planned_hours, status FROM modules ORDER BY module_id;
SELECT schedule_id, course_id, module_id, schedule_date, topic, status FROM schedules ORDER BY schedule_date;
SELECT log_id, schedule_id, staff_id, status FROM teaching_logs ORDER BY log_id;
SELECT weekly_schedule_id, course_id, start_date, end_date FROM weekly_schedules ORDER BY weekly_schedule_id;
