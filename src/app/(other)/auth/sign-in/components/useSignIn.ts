'use client'

import { signIn } from 'next-auth/react'
import { useRouter } from 'next/navigation'
import { useState } from 'react'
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
  const { push } = useRouter()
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
    setLoading(true)
    try {
      const res = await signIn('credentials', {
        redirect: false,
        email: values?.email,
        password: values?.password,
      })
      if (res?.ok) {
        push(queryParams['redirectTo'] ?? '/dashboards/analytics')
        showNotification({ message: 'Giriş başarılı. Yönlendiriliyorsunuz...', variant: 'success' })
      } else {
        showNotification({ message: res?.error ?? 'E-posta veya şifre hatalı', variant: 'danger' })
      }
    } finally {
      setLoading(false)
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
        callbackUrl: queryParams['redirectTo'] ?? '/dashboards/analytics',
        redirect: true,
      })
    )

  const signInWithFacebook = () =>
    runWithLoading(() =>
      signIn('facebook', {
        callbackUrl: queryParams['redirectTo'] ?? '/dashboards/analytics',
        redirect: true,
      })
    )

  return { loading, login, control, signInWithGoogle, signInWithFacebook }
}
