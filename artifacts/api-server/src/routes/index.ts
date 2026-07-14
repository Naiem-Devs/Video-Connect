import { Router, type IRouter } from "express";
import healthRouter from "./health";
import authRouter from "./auth";
import usersRouter from "./users";
import sectionsRouter from "./sections";
import classesRouter from "./classes";
import materialsRouter from "./materials";
import quizzesRouter from "./quizzes";
import attendanceRouter from "./attendance";
import handRaisesRouter from "./handRaises";
import chatRouter from "./chat";
import performanceRouter from "./performance";
import adminRouter from "./admin";

const router: IRouter = Router();

router.use(healthRouter);
router.use(authRouter);
router.use(usersRouter);
router.use(sectionsRouter);
router.use(classesRouter);
router.use(materialsRouter);
router.use(quizzesRouter);
router.use(attendanceRouter);
router.use(handRaisesRouter);
router.use(chatRouter);
router.use(performanceRouter);
router.use(adminRouter);

export default router;
