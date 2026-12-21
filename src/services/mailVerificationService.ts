import nodemailer from 'nodemailer'
import { CONFIG } from '../config/config'
import crypto from 'crypto'

const createTransporter = (): nodemailer.Transporter => {
    return nodemailer.createTransport({
        service: 'gmail',
        auth: {
            user: CONFIG.EMAIL_USER,
            pass: CONFIG.EMAIL_PASSWORD
        }
    })
}

const escapeHtml = (value: string): string => {
    return value
        .replace(/&/g, '&amp;')
        .replace(/</g, '&lt;')
        .replace(/>/g, '&gt;')
        .replace(/"/g, '&quot;')
        .replace(/'/g, '&#39;')
}

export const sendVerificationEmail = async (
    email: string,
    token: string,
    firstName: string
): Promise<void> => {
    const transporter = createTransporter()

    const trimmedToken = token.trim()

    const verificationUrl: string = `${CONFIG.FRONTEND_URL}/verify-email?token=${trimmedToken}`
    const safeFirstName = escapeHtml(firstName)

    const mailOptions = {
        from: process.env.EMAIL_USER,
        to: email,
        subject: 'Verify your email address',
        html: `
            <h1>Hello ${safeFirstName}!</h1>
            <p>Thank you for registering. Please verify your email address by clicking the link below:</p>
            <a href="${verificationUrl}">Verify Email</a>
            <p>This link will expire in 7 days.</p>
            <p>If you didn't create this account, please ignore this email.</p>
        `
    }

    await transporter.sendMail(mailOptions)
}

export const sendAdminNewUserNotification = async (
    adminEmails: string[],
    newUser: {
        email: string
        firstName: string
        lastName: string
        createdAt: string
    }
): Promise<void> => {
    const recipients = Array.from(
        new Set(
            adminEmails
                .map((email) => email.trim().toLowerCase())
                .filter(Boolean)
        )
    )

    if (recipients.length === 0) {
        return
    }

    const transporter = createTransporter()

    const safeFirstName = escapeHtml(newUser.firstName)
    const safeLastName = escapeHtml(newUser.lastName)
    const safeEmail = escapeHtml(newUser.email)
    const safeCreatedAt = escapeHtml(newUser.createdAt)

    const mailOptions = {
        from: CONFIG.EMAIL_USER,
        to: recipients.join(', '),
        subject: `New user registration: ${newUser.firstName} ${newUser.lastName}`,
        html: `
            <h1>New user registered</h1>
            <p>A new user has just registered on AddiPi:</p>
            <ul>
                <li><strong>Name:</strong> ${safeFirstName} ${safeLastName}</li>
                <li><strong>Email:</strong> ${safeEmail}</li>
                <li><strong>Registered at:</strong> ${safeCreatedAt}</li>
            </ul>
            <p>The user has been sent a verification email and has not verified their account yet.</p>
        `
    }

    await transporter.sendMail(mailOptions)
}

export const genVerificationToken = (
): {verificationToken: string, verificationTokenExpiry: string} => {
    const verificationToken: string = crypto.randomBytes(32).toString('hex').trim()
    const verificationTokenExpiry: string = new Date(
        Date.now() + 7 * 24 * 60 * 60 * 1000
    ).toISOString().trim()

    return { verificationToken, verificationTokenExpiry }
}
