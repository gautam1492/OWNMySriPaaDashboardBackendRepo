import "dotenv/config";
import { PrismaClient, RoleName } from "@prisma/client";
import bcrypt from "bcryptjs";
import { z } from "zod";
import { ROLES } from "../src/constants/index.js";
import { PERMISSIONS } from "../src/constants/permissions.js";

const prisma = new PrismaClient();

async function main() {
    const settings = z
        .object({
            SEED_SUPER_ADMIN_EMAIL: z.string().trim().toLowerCase().email().max(255),
            SEED_SUPER_ADMIN_NAME: z.string().trim().min(2).max(160).default("Super Admin"),
            SEED_SUPER_ADMIN_PASSWORD: z.string().min(12).max(72),
        })
        .safeParse(process.env);
    if (!settings.success) {
        throw new Error(
            "Configure SEED_SUPER_ADMIN_EMAIL, SEED_SUPER_ADMIN_NAME (optional), and SEED_SUPER_ADMIN_PASSWORD (12–72 characters).",
        );
    }
    const {
        SEED_SUPER_ADMIN_EMAIL: email,
        SEED_SUPER_ADMIN_NAME: name,
        SEED_SUPER_ADMIN_PASSWORD: password,
    } = settings.data;
    if (Buffer.byteLength(password, "utf8") > 72) {
        throw new Error("SEED_SUPER_ADMIN_PASSWORD must not exceed 72 UTF-8 bytes.");
    }
    const passwordHash = await bcrypt.hash(password, 12);

    const created = await prisma.$transaction(
        async (tx) => {
            for (const role of Object.values(ROLES)) {
                await tx.role.upsert({
                    where: { name: role as RoleName },
                    update: {},
                    create: { name: role as RoleName },
                });
            }
            for (const key of Object.values(PERMISSIONS)) {
                await tx.permission.upsert({
                    where: { key },
                    update: {},
                    create: { key, name: key },
                });
            }
            const existing = await tx.user.findUnique({
                where: { email },
                include: { role: true },
            });
            if (existing) {
                if (existing.role.name !== ROLES.SUPER_ADMIN) {
                    throw new Error(
                        "The configured bootstrap email already belongs to a different role.",
                    );
                }
                return false;
            }
            // Bootstrap creates only the first account. Later accounts use invitations.
            if (await tx.user.count()) {
                throw new Error(
                    "Accounts already exist. Use the existing Super Admin to manage access.",
                );
            }
            const role = await tx.role.findUniqueOrThrow({ where: { name: ROLES.SUPER_ADMIN } });
            await tx.user.create({
                data: {
                    email,
                    name,
                    passwordHash,
                    roleId: role.id,
                    isActive: true,
                    isVerified: true,
                },
            });
            return true;
        },
        { timeout: 30_000 },
    );
    console.info(
        created ? "Initial Super Admin created." : "Super Admin already exists; account preserved.",
    );
}

main()
    .catch(() => {
        console.error(
            "Bootstrap failed. Check seed configuration and database availability. No credentials are logged.",
        );
        process.exitCode = 1;
    })
    .finally(() => prisma.$disconnect());
