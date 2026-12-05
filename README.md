\# ServiceHub – MERN Stack Service Provider Marketplace



ServiceHub is a full-stack service provider marketplace built using the MERN stack. It connects customers with service providers, allowing customers to explore services and make bookings while providers manage their services and booking requests.



\## Project Overview



ServiceHub provides a platform where customers can discover available services, book services, and track booking status. Service providers can register, publish services, and manage customer bookings.



The application uses MongoDB Atlas for cloud database storage, Express.js and Node.js for backend APIs, and React for the frontend.



\## Features



\### Authentication and User Management

\- User registration and login

\- JWT-based authentication

\- Customer and service provider roles

\- Protected API routes



\### Service Management

\- Browse available services

\- View service details

\- Create new services

\- Update existing services

\- Delete services

\- Manage provider services



\### Booking Management

\- Customers can book available services

\- Customers can view their bookings

\- Providers can view booking requests

\- Providers can accept or reject bookings

\- Customers can track booking status



\### User Interface

\- Responsive React frontend

\- Service listing and filtering

\- Customer and provider dashboards

\- Forms for service and booking management



\## Technology Stack



| Layer | Technologies |

|---|---|

| Frontend | React.js, Vite, HTML, CSS, JavaScript |

| Backend | Node.js, Express.js |

| Database | MongoDB Atlas |

| ODM | Mongoose |

| Authentication | JSON Web Tokens (JWT) |

| API | REST API |

| Version Control | Git and GitHub |



\## Project Structure



```text

ServiceHub/

│

├── client/

│   ├── public/

│   ├── src/

│   │   ├── assets/

│   │   ├── App.jsx

│   │   ├── App.css

│   │   ├── ServiceCard.jsx

│   │   ├── ProviderDashboard.css

│   │   ├── index.css

│   │   └── main.jsx

│   ├── .env.example

│   ├── package.json

│   └── vite.config.js

│

├── server/

│   ├── src/

│   │   ├── config/

│   │   │   └── db.js

│   │   ├── middleware/

│   │   │   └── authMiddleware.js

│   │   ├── models/

│   │   │   ├── Booking.js

│   │   │   ├── Service.js

│   │   │   └── User.js

│   │   ├── routes/

│   │   │   ├── authRoutes.js

│   │   │   ├── bookingRoutes.js

│   │   │   └── serviceRoutes.js

│   │   ├── backupServices.js

│   │   ├── inspectServices.js

│   │   └── server.js

│   ├── .env.example

│   └── package.json

│

├── .gitignore

└── README.md

```



\## Prerequisites



Install the following before running the application:



\- Node.js

\- npm

\- Git

\- MongoDB Atlas account



\## Installation and Setup



\### 1. Clone the Repository



```bash

git clone https://github.com/yuvakirang/ServiceHub.git

cd ServiceHub

```



\### 2. Backend Setup



Navigate to the server directory:



```bash

cd server

npm install

```



Create a `.env` file inside the `server` directory using `.env.example` as a reference.



Configure the following environment variables:



```env

PORT=5000

CLIENT\_URL=http://localhost:5173

MONGODB\_URI=your\_mongodb\_atlas\_connection\_string

JWT\_SECRET=your\_long\_random\_secret

JWT\_EXPIRES\_IN=1h

SEED\_PROVIDER\_EMAIL=provider@example.com

```



Replace the MongoDB URI and JWT secret with your own private values.



Start the backend:



```bash

npm run dev

```



The backend runs at:



```text

http://localhost:5000

```



Health check endpoint:



```text

http://localhost:5000/api/health

```



\### 3. Frontend Setup



Open another terminal and navigate to the client directory:



```bash

cd ServiceHub/client

npm install

```



Create a `.env` file inside the `client` directory:



```env

VITE\_API\_URL=http://localhost:5000/api

```



Start the frontend:



```bash

npm run dev

```



The frontend runs at:



```text

http://localhost:5173

```



\## API Overview



The backend provides REST API functionality for:



| API Route | Purpose |

|---|---|

| `/api/health` | Backend health check |

| `/api/auth` | Authentication and user management |

| `/api/services` | Service management |

| `/api/bookings` | Booking management |



Refer to the backend route files for the implemented endpoints and request formats.



\## Database



ServiceHub uses MongoDB Atlas as its cloud database.



The application stores information related to:

\- Users

\- Services

\- Bookings



Configure your own MongoDB Atlas connection string through the backend environment variables.



\## Environment Variable Security



Sensitive configuration is stored in local `.env` files.



\- Never upload `.env` files to GitHub.

\- Never expose MongoDB credentials.

\- Never publish JWT secrets.

\- Use `.env.example` as a configuration template.



\## Production Build



To build the frontend for production:



```bash

cd client

npm run build

```



The production build is generated inside the `client/dist` directory.



\## Deployment



The project is being prepared for cloud deployment using:



\- MongoDB Atlas – Database hosting

\- Render – Backend hosting

\- Vercel – Frontend hosting



Deployment URLs will be added here after successful deployment.



\## Future Enhancements



\- Improved service search and filtering

\- User profile management

\- Service reviews and ratings

\- Booking notifications

\- Online payment integration

\- Enhanced dashboard analytics



\## Author



\*\*Yuva Kiran\*\*



GitHub: \[@yuvakirang](https://github.com/yuvakirang)



\## License



This project is currently available as a public GitHub repository. A formal license has not yet been added.

