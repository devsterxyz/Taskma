import "dotenv/config"
import express from 'express'
import cors from "cors"
import "./oauth/google.strategy.js"
import passport from "passport"
import cookieParser from 'cookie-parser'

let app = express()

app.set("trust proxy", 1)

app.use(cors({
  origin: [
    "https://taskma-blond.vercel.app",
    "http://localhost:5173",
  ],
  credentials: true,
}))

app.use(express.json({ limit: "16kb" }))
app.use(express.urlencoded({ extended: true }))
app.use(cookieParser()) 


app.use(passport.initialize())

app.get('/', (req, res) => {
  res.json({ message: "working" })
})

import userRouter from './routes/user.routes.js'
import todoRouter from './routes/todo.routes.js'
import authRoutes from "./routes/auth.routes.js"

app.use('/user', userRouter)
app.use('/todo', todoRouter)
app.use('/auth', authRoutes)

const PORT = Number(process.env.PORT) || 3000

app.listen(PORT, (error?: NodeJS.ErrnoException) => {
  if (error) {
    if (error.code === "EADDRINUSE") {
      console.error(`Port ${PORT} is already in use.`)
    } else if (error.code === "EPERM") {
      console.error(`Permission denied while opening port ${PORT}.`)
    } else {
      console.error(`Failed to start server on port ${PORT}`, error)
    }
    process.exit(1)
  }
  console.log(`Server running on port ${PORT}`)
})