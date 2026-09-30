'use client'

import { signIn } from 'next-auth/react'
import { useRef, useState } from 'react'
import { loginDestination } from '@/lib/login-destination'
import { useForm } from 'react-hook-form'
import * as yup from 'yup'
import { yupResolver } from '@hookform/resolvers/yup'

import { useNotificationContext } from '@/context/useNotificationContext'
import useQueryParams from '@/hooks/useQueryParams'

const loginFormSchema = yup.object({
  email: yup.string().email('Geçerli bir e-posta girin').required('E-posta girin'),
  password: yup.string().required('Şifre girin'),
})

type LoginFormFields = yup.InferType<typeof loginFormSchema>

export default function useSignIn() {
  const [loading, setLoading] = useState(false)
  const submitting = useRef(false)
  const { showNotification } = useNotificationContext()
  const queryParams = useQueryParams()

  const { control, handleSubmit } = useForm<LoginFormFields>({
    resolver: yupResolver(loginFormSchema),
    defaultValues: {
      email: '',
      password: '',
    },
  })

  const login = handleSubmit(async (values: LoginFormFields) => {
    if (submitting.current) return
    submitting.current = true
    let navigating = false
    setLoading(true)
    try {
      const res = await signIn('credentials', {
        redirect: false,
        email: values?.email,
        password: values?.password,
      })
      if (res?.ok && !res.error) {
        // A document navigation discards pre-login router/session cache and sends the new cookie.
        window.location.replace(loginDestination(queryParams['redirectTo']))
        navigating = true
        showNotification({ message: 'Giriş başarılı. Yönlendiriliyorsunuz...', variant: 'success' })
      } else {
        showNotification({ message: res?.error ?? 'E-posta veya şifre hatalı', variant: 'danger' })
      }
    } catch {
      showNotification({ message: 'Giriş tamamlanamadı. Bağlantınızı kontrol edip tekrar deneyin.', variant: 'danger' })
    } finally {
      if (!navigating) { submitting.current = false; setLoading(false) }
    }
  })

  const runWithLoading = async (fn: () => Promise<unknown>) => {
    setLoading(true)
    try {
      await fn()
    } finally {
      setLoading(false)
    }
  }

  const signInWithGoogle = () =>
    runWithLoading(() =>
      signIn('google', {
        callbackUrl: loginDestination(queryParams['redirectTo']),
        redirect: true,
      })
    )

  const signInWithFacebook = () =>
    runWithLoading(() =>
      signIn('facebook', {
        callbackUrl: loginDestination(queryParams['redirectTo']),
        redirect: true,
      })
    )

  return { loading, login, control, signInWithGoogle, signInWithFacebook }
}
