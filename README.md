TeamFlow – Enterprise Project & Task Management System

A full-stack MERN application that helps teams manage projects, assign tasks, track progress, and collaborate efficiently.


1. Project Overview

TeamFlow is a role-based project and task management platform designed to simplify team collaboration and workflow management. It provides a centralized dashboard for managing projects, monitoring employee workloads, tracking deadlines, and communicating with team members.


2. Key Features

- Authentication:Secure login and registration using JWT.
- Role-Based Access: Admin, Manager, and Employee roles.
- Project Management: Create, update, and manage projects.
- Task Management: Create, assign, edit, and delete tasks.
- Task Tracking: Monitor Todo, In Progress, and Done statuses.
- Deadline Management: Track due dates and overdue tasks.
- Dashboard Analytics: View project statistics and task completion.
- Employee Management: Manage employee accounts and assignments.
- Notifications: Task notifications and deadline reminders.
- Team Messaging: Direct communication between team members.
- Activity Log: Monitor important team activities.
- Responsive UI: Works across desktop and mobile screens.


3. Technology Stack
- Frontend: React.js, Vite, CSS
- Backend: Node.js, Express.js
- Database: MongoDB, Mongoose
- Authentication: JWT, bcrypt
- API: REST API, Axios
- Charts: Recharts
- Icons: Lucide React


4. Screenshots

Dashboard
![Dashboard](./screenshots/dashboard.png)

Project Management
![Projects](./screenshots/Projects.png)

Task Management
![Tasks](./screenshots/TaskManagement.jpeg)

Team Messaging
![Messages](./screenshots/TeamMessages.jpeg)


5. Installation & Setup:-

Requirements: Node.js 20+, npm, and MongoDB.
Clone the repository

bash
git clone YOUR_GITHUB_REPOSITORY_URL
cd enterprise-task-manager

Install dependencies:
npm install


Configure environment variables:-

Create server/.env using server/.env.example.

Create client/.env using client/.env.example.

Configure your MongoDB connection, JWT secret, and frontend API URL.

Run the application:
npm run dev

Open the frontend at:
http://localhost:5173


6. User Roles

Role | Access 

Admin:  Manage employees, projects, tasks, and team activities 
Manage:  Manage projects, assign tasks, and monitor employees 
Employee: View assigned tasks and update task status 

The first registered account receives the Admin role. Subsequent registrations receive the Employee role.

7. Future Improvements
- Automated testing
- Email verification and password recovery
- Real-time messaging
- Production deployment and monitoring


8. Author

Khushi Kumari

- GitHub:https://github.com/khushi2255
- LinkedIn:https://www.linkedin.com/in/khushi45/


TeamFlow – Organize Projects. Manage Tasks. Collaborate Better.