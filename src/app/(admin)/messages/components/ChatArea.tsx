'use client'
import EmojiPicker from 'emoji-picker-react'
import clsx from 'clsx'

import { yupResolver } from '@hookform/resolvers/yup'
import { Fragment, useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { useSession } from 'next-auth/react'
import {
  Button,
  Card,
  CardHeader,
  Col,
  Dropdown,
  DropdownItem,
  DropdownMenu,
  DropdownToggle,
  Modal,
  ModalBody,
  ModalHeader,
  Offcanvas,
  OffcanvasHeader,
  Row,
} from 'react-bootstrap'
import { useForm } from 'react-hook-form'
import * as yup from 'yup'

import IconifyIcon from '@/components/wrappers/IconifyIcon'
import SimplebarReactClient from '@/components/wrappers/SimplebarReactClient'
import { useChatContext } from '@/context/useChatContext'
import { useLayoutContext } from '@/context/useLayoutContext'
import type { ChatMessageType, UserType } from '@/types/data'
import { addOrSubtractMinutesFromDate } from '@/utils/date'
import { getFileExtensionIcon } from '@/utils/get-icons'

import small1 from '@/assets/images/small/img-1.jpg'
import small2 from '@/assets/images/small/img-2.jpg'
import small3 from '@/assets/images/small/img-3.jpg'
import avatar10 from '@/assets/images/users/avatar-10.jpg'
import TextFormInput from '@/components/from/TextFormInput'
import AppAvatar from '@/components/ui/AppAvatar'
import Image from 'next/image'
import Link from 'next/link'
import { toast } from 'react-toastify'

function getMessageText(message: ChatMessageType): string {
  if (message.message.type === 'text' && typeof message.message.value === 'string') return message.message.value
  if (message.message.type === 'file' && Array.isArray(message.message.value))
    return message.message.value.map((f) => (typeof f === 'object' && f && 'name' in f ? (f as { name?: string }).name : '')).filter(Boolean).join(', ')
  return ''
}

const MessageDropdown = ({
  message,
  toUser,
  onReply,
  onCopy,
  onDelete,
}: {
  message: ChatMessageType
  toUser: UserType
  onReply: (text: string) => void
  onCopy: (text: string) => void
  onDelete: (id: string) => void
}) => {
  const text = getMessageText(message)
  return (
    <Dropdown drop={message.from.id === toUser.id ? 'end' : 'start'} className="chat-conversation-actions">
      <DropdownToggle as={'a'} role="button" className="ps-1">
        <IconifyIcon icon="bx:dots-vertical-rounded" className="fs-18" />
      </DropdownToggle>
      <DropdownMenu>
        <DropdownItem onClick={() => text && onReply(text)}>
          <IconifyIcon icon="bx:share" className="me-2" />
          Yanıtla
        </DropdownItem>
        <DropdownItem onClick={() => text && navigator.clipboard?.writeText(text).then(() => onCopy(text))}>
          <IconifyIcon icon="bx:copy" className="me-2" />
          Kopyala
        </DropdownItem>
        <DropdownItem onClick={() => onDelete(message.id)} className="text-danger">
          <IconifyIcon icon="bx:trash" className="me-2" />
          Sil
        </DropdownItem>
      </DropdownMenu>
    </Dropdown>
  )
}

const VideoCall = ({ selectedUser }: { selectedUser: UserType }) => {
  const { videoCall } = useChatContext()
  return (
    <>
      <li className="list-inline-item fs-20 dropdown">
        <div
          role="button"
          className="btn btn-light avatar-sm d-flex align-items-center justify-content-center text-dark fs-20"
          onClick={videoCall.toggle}>
          <span>
            {' '}
            <IconifyIcon icon="solar:videocamera-record-bold-duotone" />
          </span>
        </div>
      </li>

      <Modal
        show={videoCall.open}
        onHide={videoCall.toggle}
        centered
        contentClassName="video-call"
        className="fade mx-auto d-flex"
        id="videocall"
        aria-hidden="true">
        <ModalHeader className="border-0 mb-5 justify-content-end">
          <div className="video-call-head">
            <AppAvatar src={typeof selectedUser.avatar === 'string' ? selectedUser.avatar : ''} className="rounded" alt="avatar-4" size={96} />
          </div>
        </ModalHeader>
        <ModalBody>
          <div className="video-call-action text-center pt-4 pb-0">
            <ul className="d-flex align-items-center justify-content-evenly bg-dark m-3 p-2 rounded-pill">
              <li className="list-inline-item avatar-sm me-2">
                <Link href="" className="avatar-title rounded-circle bg-soft-light text-white fs-16">
                  <IconifyIcon icon="ri:mic-off-line" />
                </Link>
              </li>
              <li className="list-inline-item avatar-sm">
                <Link href="" className="avatar-title rounded-circle bg-soft-light text-white fs-16">
                  <IconifyIcon icon="ri:volume-up-line" />
                </Link>
              </li>
              <li className="list-inline-item avatar-sm me-2">
                <Link href="" className="avatar-title rounded-circle bg-soft-light text-white fs-16">
                  <IconifyIcon icon="ri:camera-switch-line" />
                </Link>
              </li>
              <li className="list-inline-item avatar-sm">
                <Link href="" className="avatar-title rounded-circle bg-soft-light text-white fs-16">
                  <IconifyIcon icon="ri:camera-off-line" />
                </Link>
              </li>
              <li className="list-inline-item fw-bold" data-bs-dismiss="modal">
                <Button variant="danger" size="sm" onClick={videoCall.toggle} className="rounded-pill d-flex icons-center">
                  <IconifyIcon width={13} height={13} icon="ri:phone-line" className="me-1" />
                  10:02
                </Button>
              </li>
            </ul>
          </div>
        </ModalBody>
      </Modal>
    </>
  )
}

const VoiceCall = ({ selectedUser }: { selectedUser: UserType }) => {
  const { voiceCall } = useChatContext()
  return (
    <>
      <li className="list-inline-item fs-20 dropdown">
        <div
          role="button"
          className="btn btn-light avatar-sm d-flex align-items-center justify-content-center text-dark fs-20"
          onClick={voiceCall.toggle}>
          <span>
            {' '}
            <IconifyIcon icon="solar:outgoing-call-rounded-bold-duotone" />
          </span>
        </div>
      </li>

      <Modal
        show={voiceCall.open}
        onHide={voiceCall.toggle}
        centered
        contentClassName="voice-call  mx-auto d-flex"
        className="fade"
        id="voicecall"
        aria-hidden="true">
        <ModalHeader className="border-0 mt-5 justify-content-center">
          <div className="voice-call-head">
            <AppAvatar src={typeof selectedUser.avatar === 'string' ? selectedUser.avatar : ''} className="rounded-circle" alt="avatar-4" size={96} />
          </div>
        </ModalHeader>
        <ModalBody className="pt-0 text-center">
          <h5>{selectedUser.name}</h5>
          <p className="mb-5">Aranıyor...</p>
          <div className="voice-call-action pt-4 pb-0">
            <ul className="d-flex align-items-center justify-content-between bg-dark mx-5 mb-3 p-2 rounded-pill">
              <li className="list-inline-item avatar-sm me-2">
                <Link href="" className="avatar-title rounded-circle bg-soft-light text-white fs-16">
                  <IconifyIcon icon="ri:mic-off-line" />
                </Link>
              </li>
              <li className="list-inline-item avatar-sm me-2" data-bs-dismiss="modal">
                <Link href="" onClick={voiceCall.toggle} className="avatar-title rounded-circle bg-danger text-white fs-18">
                  <IconifyIcon icon="solar:end-call-linear" />
                </Link>
              </li>
              <li className="list-inline-item avatar-sm">
                <Link href="" className="avatar-title rounded-circle bg-soft-light text-white fs-16">
                  <IconifyIcon icon="ri:volume-up-line" />
                </Link>
              </li>
            </ul>
          </div>
        </ModalBody>
      </Modal>
    </>
  )
}

const ProfileDetail = ({ selectedUser }: { selectedUser: UserType }) => {
  const { chatProfile } = useChatContext()

  return (
    <>
      <li className="list-inline-item fs-20 dropdown">
        <div
          role="button"
          className="btn btn-light avatar-sm d-flex align-items-center justify-content-center text-dark fs-20"
          onClick={chatProfile.toggle}>
          <span>
            {' '}
            <IconifyIcon icon="solar:user-bold-duotone" />
          </span>
        </div>
      </li>

      <Offcanvas
        show={chatProfile.open}
        onHide={chatProfile.toggle}
        placement="end"
        className="shadow border-start"
        data-bs-scroll="true"
        tabIndex={-1}>
        <OffcanvasHeader closeButton>
          <h5 className="offcanvas-title text-truncate w-50" id="user-profileLabel">
            Profil
          </h5>
        </OffcanvasHeader>
        <SimplebarReactClient className="offcanvas-body p-0 h-100">
          <div className="p-3">
            <div className="text-center">
              <AppAvatar src={typeof selectedUser.avatar === 'string' ? selectedUser.avatar : ''} alt="shreyu" className="img-thumbnail avatar-lg rounded-circle mb-1" size={96} />
              <h4>{selectedUser.name}</h4>
              <Button variant="primary" size="sm" className="mt-1">
                <IconifyIcon icon="bi:envelope" className="me-1" />
                E-posta Gönder
              </Button>
              <p className="text-muted mt-2 fs-14">
                Son etkileşim:
                <strong className={`text-${selectedUser.activityStatus === 'offline' ? 'danger' : 'success'}`}> {selectedUser.activityStatus}</strong>
              </p>
            </div>
            <div className="mt-3">
              <hr />
              <p className="mt-3 mb-1">
                <strong className="icons-center">
                  <IconifyIcon icon="ri:phone-line" className="me-1" />
                  Telefon:
                </strong>
              </p>
              <p>+1 {selectedUser.contact}</p>
              <p className="mt-3 mb-1">
                <strong className="icons-center">
                  <IconifyIcon icon="ri:map-pin-line" className="me-1" />
                  Konum:
                </strong>
              </p>
              <p>{selectedUser.location}</p>
              <p className="mt-3 mb-1">
                <strong className="icons-center">
                  <IconifyIcon icon="ri:global-line" className="me-1" />
                  Diller:
                </strong>
              </p>
              <p>
                {selectedUser.languages.map((language, idx) => (
                  <Fragment key={idx}>{language}, </Fragment>
                ))}
              </p>
              <p className="mt-3 mb-2">
                <strong className="icons-center">
                  <IconifyIcon icon="ri:group-3-line" className="me-1" />
                  Gruplar:
                </strong>
              </p>
              <p className="mb-0">
                <span className="badge badge-soft-success p-1 fs-14 me-1">İş</span>
                <span className="badge badge-soft-primary p-1 fs-14">Arkadaşlar</span>
              </p>
            </div>
            <h5 className="mt-3">
              <span role="button" className="my-0">
                <span className="float-end">Tümü</span>
                Paylaşılan fotoğraflar
              </span>
            </h5>
            <Row className="gx-1 pt-2">
              <Col xs={4}>
                <div role="button">
                  <Image src={small1} alt="img-1" className="img-fluid rounded" width={96} height={96} />
                </div>
              </Col>
              <Col xs={4}>
                <div role="button">
                  <Image src={small2} alt="img-2" className="img-fluid rounded" width={96} height={96} />
                </div>
              </Col>
              <Col xs={4}>
                <div className="position-relative overflow-hidden rounded">
                  <div role="button">
                    <Image src={small3} alt="img-3" className="img-fluid rounded" width={96} height={96} />
                    <div className="bg-overlay bg-dark" />
                    <h3 className="position-absolute top-50 start-50 translate-middle my-0 text-white">+3</h3>
                  </div>
                </div>
              </Col>
            </Row>
          </div>
        </SimplebarReactClient>
      </Offcanvas>
    </>
  )
}

const formatMessageTime = (date: Date) => new Date(date).toLocaleTimeString('tr-TR', { hour: '2-digit', minute: '2-digit' })

const UserMessage = ({
  message,
  toUser,
  onReply,
  onCopy,
  onDelete,
}: {
  message: ChatMessageType
  toUser: UserType
  onReply: (text: string) => void
  onCopy: (text: string) => void
  onDelete: (id: string) => void
}) => {
  const timeStr = formatMessageTime(message.sentOn ?? new Date())
  return (
    <li className={clsx('clearfix gap-2 d-flex', { 'justify-content-end odd': message.from.id === toUser.id })}>
      {message.from.id != toUser.id && (
        <div className="chat-avatar text-center">
          <AppAvatar src={typeof message.from.avatar === 'string' ? message.from.avatar : ''} alt="avatar" className="avatar rounded-circle" size={36} />
        </div>
      )}
      <div className={clsx('chat-conversation-text', { 'ms-0': message.from.id === toUser.id })}>
        {message.from.id === toUser.id ? (
          <p className="mb-2  text-end">
            {timeStr} <span className={`text-dark fw-medium me-1 `}>{message.from.id === toUser.id ? 'Siz' : message.from.name}</span>{' '}
          </p>
        ) : (
          <p className="mb-2">
            <span className={`text-dark fw-medium me-1 `}>{message.from.id === toUser.id ? 'Siz' : message.from.name}</span> {timeStr}
          </p>
        )}
        <div className={clsx('d-flex', { 'justify-content-end': message.from.id === toUser.id })}>
          {message.from.id === toUser.id && <MessageDropdown message={message} toUser={toUser} onReply={onReply} onCopy={onCopy} onDelete={onDelete} />}
          <div className="chat-ctext-wrap d-flex ">
            {message.message.type === 'text' && typeof message.message.value === 'string' && <p className="">{message.message.value}</p>}
            {message.message.type === 'file' &&
              typeof message.message.value === 'object' &&
              message.message.value.map((item, idx) => (
                <Fragment key={idx}>
                  {item.preview && (
                    <div role=" button" key={idx}>
                      <Image src={item.preview} alt="attachment" height={84} width={121} className="img-thumbnail me-1" />
                    </div>
                  )}
                  {item.name && (
                    <div className="d-flex align-items-center justify-content-center">
                      <div className="flex-shrink-0">
                        <IconifyIcon icon={getFileExtensionIcon(item.name)} className="fs-24 me-1 text-success" />
                      </div>
                      <div className="flex-grow-1">
                        <span role="button" className="text-dark">
                          {item.name}
                        </span>
                        <p className="mb-0">{item.size} MB</p>
                      </div>
                    </div>
                  )}
                </Fragment>
              ))}
          </div>
          {message.from.id != toUser.id && <MessageDropdown message={message} toUser={toUser} onReply={onReply} onCopy={onCopy} onDelete={onDelete} />}
        </div>
      </div>
      {message.from.id === toUser.id && (
        <div className="chat-avatar text-center ms-2">
          <AppAvatar src={typeof message.from.avatar === 'string' ? message.from.avatar : ''} alt="avatar" className="avatar rounded-circle" size={36} />
        </div>
      )}
    </li>
  )
}

const ChatArea = ({
  selectedUser,
  selectedGroup,
}: {
  selectedUser: UserType | null
  selectedGroup?: { id: string; name: string } | null
}) => {
  const [userMessages, setUserMessages] = useState<ChatMessageType[]>([])
  const [myAvatar, setMyAvatar] = useState<string | null>(null)

  const messageSchema = yup.object({
    newMessage: yup.string().required('Mesaj girin'),
  })

  const { reset, handleSubmit, control, setValue, getValues } = useForm({
    resolver: yupResolver(messageSchema),
    defaultValues: { newMessage: '' },
  })
  const { data: session } = useSession()

  useEffect(() => {
    const loadMyAvatar = async () => {
      try {
        const res = await fetch('/api/profile')
        if (!res.ok) return
        const data = (await res.json()) as { avatar?: string | null }
        if (data?.avatar) setMyAvatar(data.avatar)
      } catch {
        // no-op
      }
    }
    loadMyAvatar()
  }, [])

  const normalizedMyAvatar = useMemo(() => {
    if (!myAvatar) return avatar10
    return myAvatar.startsWith('/') ? myAvatar : `/uploads/${myAvatar}`
  }, [myAvatar])

  const toUser = useMemo<UserType>(() => {
    if (session?.user) {
      return {
        id: session.user.id,
        name: session.user.name ?? session.user.email ?? 'Ben',
        avatar: normalizedMyAvatar,
        email: session.user.email ?? '',
        mutualCount: 0,
        contact: '',
        time: new Date(),
        emailMessage: '',
        location: '',
        languages: [],
        activityStatus: 'online',
        status: 'Active',
      }
    }
    return {
      id: 'guest',
      name: 'Misafir',
      avatar: normalizedMyAvatar,
      email: '',
      mutualCount: 0,
      contact: '',
      time: new Date(),
      emailMessage: '',
      location: '',
      languages: [],
      activityStatus: 'online',
      status: 'Active',
    }
  }, [normalizedMyAvatar, session])

  const getMessagesForUser = useCallback(async () => {
    if (!toUser?.id || toUser.id === 'guest') {
      setUserMessages([])
      return
    }
    if (selectedGroup?.id) {
      try {
        const res = await fetch(`/api/chat/groups/${encodeURIComponent(selectedGroup.id)}/messages`, { cache: 'no-store' })
        if (!res.ok) {
          setUserMessages([])
          return
        }
        const data = (await res.json().catch(() => [])) as Array<{
          id: string
          text: string
          sentOn: string
          from: { id: string; name: string; avatar?: string }
        }>
        const groupUser: UserType = {
          id: `group:${selectedGroup.id}`,
          name: selectedGroup.name,
          avatar: '',
          email: '',
          mutualCount: 0,
          contact: '',
          activityStatus: 'online',
          languages: [],
          status: 'Active',
          time: new Date(),
          location: '',
        }
        const mapped: ChatMessageType[] = data.map((m) => ({
          id: m.id,
          from: {
            id: m.from.id,
            name: m.from.name,
            avatar: m.from.avatar || '',
            email: '',
            mutualCount: 0,
            contact: '',
            activityStatus: 'online',
            languages: [],
            status: 'Active',
            time: new Date(m.sentOn),
            location: '',
          },
          to: groupUser,
          message: { type: 'text', value: m.text },
          sentOn: new Date(m.sentOn),
        }))
        setUserMessages(mapped)
      } catch {
        setUserMessages([])
      }
      return
    }
    if (!selectedUser) {
      setUserMessages([])
      return
    }
    try {
      const res = await fetch(`/api/chat/messages?peerId=${encodeURIComponent(selectedUser.id)}`, { cache: 'no-store' })
      if (!res.ok) {
        setUserMessages([])
        return
      }
      const data = (await res.json().catch(() => [])) as Array<{
        id: string
        fromUserId: string
        toUserId: string
        text: string
        sentOn: string
      }>
      const mapped: ChatMessageType[] = data.map((m) => ({
        id: m.id,
        from: m.fromUserId === toUser.id ? toUser : selectedUser,
        to: m.toUserId === toUser.id ? toUser : selectedUser,
        message: { type: 'text', value: m.text },
        sentOn: new Date(m.sentOn),
      }))
      setUserMessages(mapped)
    } catch {
      setUserMessages([])
    }
  }, [selectedGroup, selectedUser, toUser])

  useEffect(() => {
    getMessagesForUser()
  }, [getMessagesForUser])

  useEffect(() => {
    const id = setInterval(() => {
      getMessagesForUser()
    }, 3000)
    return () => clearInterval(id)
  }, [getMessagesForUser])

  const sendChatMessage = async (values: { newMessage?: string }) => {
    const text = (values.newMessage ?? '').trim()
    if (!text) return
    if (!toUser?.id || toUser.id === 'guest') return

    if (selectedGroup?.id) {
      const optimisticGroup: ChatMessageType = {
        id: `local-${Date.now()}`,
        from: toUser,
        to: {
          id: `group:${selectedGroup.id}`,
          name: selectedGroup.name,
          avatar: '',
          email: '',
          mutualCount: 0,
          contact: '',
          activityStatus: 'online',
          languages: [],
          status: 'Active',
          time: new Date(),
          location: '',
        },
        message: { type: 'text', value: text },
        sentOn: addOrSubtractMinutesFromDate(0),
      }
      setUserMessages((prev) => [...prev, optimisticGroup])
      reset()
      try {
        const res = await fetch(`/api/chat/groups/${encodeURIComponent(selectedGroup.id)}/messages`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ text }),
        })
        if (!res.ok) toast.error('Mesaj gonderilemedi')
        await getMessagesForUser()
      } catch {
        toast.error('Mesaj gonderilemedi')
      }
      return
    }

    if (!selectedUser?.id) return

    const optimistic: ChatMessageType = {
      id: `local-${Date.now()}`,
      from: toUser,
      to: selectedUser,
      message: { type: 'text', value: text },
      sentOn: addOrSubtractMinutesFromDate(0),
    }
    setUserMessages((prev) => [...prev, optimistic])
    reset()

    try {
      const res = await fetch('/api/chat/messages', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ toUserId: selectedUser.id, text }),
      })
      if (!res.ok) {
        toast.error('Mesaj gonderilemedi')
      }
      await getMessagesForUser()
    } catch {
      toast.error('Mesaj gonderilemedi')
    }
  }

  const handleDeleteMessage = (id: string) => {
    setUserMessages((prev) => prev.filter((m) => m.id !== id))
  }

  const handleReplyMessage = (text: string) => {
    setValue('newMessage', `"${text.slice(0, 80)}${text.length > 80 ? '…' : ''}" `, { shouldValidate: false })
  }

  const handleCopyMessage = (text: string) => {
    if (typeof navigator !== 'undefined' && navigator.clipboard) {
      navigator.clipboard.writeText(text).then(() => toast.success('Panoya kopyalandı'))
    }
  }

  const AlwaysScrollToBottom = () => {
    const elementRef = useRef<HTMLDivElement>(null)
    useEffect(() => {
      if (elementRef && elementRef.current && elementRef.current.scrollIntoView) {
        elementRef.current.scrollIntoView({ behavior: 'smooth' })
      }
    })
    return <div ref={elementRef} />
  }

  const { chatList, chatProfile } = useChatContext()

  const { theme } = useLayoutContext()

  return (
    <Card className="position-relative overflow-hidden">
      <CardHeader className="d-flex align-items-center mh-100">
        <Button variant="light" onClick={chatList.toggle} className="d-xxl-none d-flex align-items-center px-2 me-2" type="button">
          <IconifyIcon icon="bx:menu" className="fs-18" />
        </Button>
        <div className="d-flex align-items-center">
          {selectedGroup ? (
            <span className="avatar avatar-md d-inline-flex align-items-center justify-content-center rounded bg-primary-subtle text-primary me-2">
              <IconifyIcon icon="ri:group-line" />
            </span>
          ) : (
            <AppAvatar src={typeof selectedUser?.avatar === 'string' ? selectedUser.avatar : ''} className="me-2 rounded" size={36} alt="avatar-4" />
          )}
          <div className="d-none d-md-flex flex-column">
            <h5 className="my-0 fs-16 fw-semibold">
              <span role="button" onClick={chatProfile.toggle} className="text-dark">
                {selectedGroup ? selectedGroup.name : selectedUser?.name}
              </span>
            </h5>
            {!selectedGroup && selectedUser && (
              <p className={`mb-0 text-${selectedUser.activityStatus === 'offline' ? 'danger' : 'success'} fw-semibold fst-italic`}>
                {selectedUser.activityStatus != 'typing' && <IconifyIcon icon="bxs:circle" className="fs-13" />}
                {selectedUser.activityStatus}
                {selectedUser.activityStatus === 'typing' && '...'}
              </p>
            )}
            {selectedGroup && <p className="mb-0 text-muted fw-semibold fst-italic">grup sohbeti</p>}
          </div>
        </div>
        <div className="flex-grow-1">
          <ul className="list-inline float-end d-flex gap-1 mb-0">
            {!selectedGroup && selectedUser && (
              <>
                <VideoCall selectedUser={selectedUser} />
                <VoiceCall selectedUser={selectedUser} />
                <ProfileDetail selectedUser={selectedUser} />
              </>
            )}

            <Dropdown className="list-inline-item fs-20 d-none d-md-flex">
              <DropdownToggle as={'a'} role="button" className="arrow-none text-dark" data-bs-toggle="dropdown" aria-expanded="false">
                <IconifyIcon icon="bx:dots-vertical-rounded" />
              </DropdownToggle>
                <DropdownMenu className="dropdown-menu-end">
                <DropdownItem onClick={chatProfile.toggle}>
                  <IconifyIcon icon="ri:user-6-line" className="me-2" />
                  Profili görüntüle
                </DropdownItem>
                <DropdownItem>
                  <IconifyIcon icon="ri:music-2-line" className="me-2" />
                  Medya, linkler ve dökümanlar
                </DropdownItem>
                <DropdownItem>
                  <IconifyIcon icon="ri:search-2-line" className="me-2" />
                  Ara
                </DropdownItem>
                <DropdownItem>
                  <IconifyIcon icon="ri:image-line" className="me-2" />
                  Duvar kağıdı
                </DropdownItem>
                <DropdownItem>
                  <IconifyIcon icon="ri:arrow-right-circle-line" className="me-2" />
                  Daha fazla
                </DropdownItem>
              </DropdownMenu>
            </Dropdown>
          </ul>
        </div>
      </CardHeader>
      <div className="chat-box">
        <SimplebarReactClient className="chat-conversation-list p-3 chatbox-height">
          {userMessages.map((message) => (
            <UserMessage
              key={message.id}
              message={message}
              toUser={toUser}
              onReply={handleReplyMessage}
              onCopy={handleCopyMessage}
              onDelete={handleDeleteMessage}
            />
          ))}
          <AlwaysScrollToBottom />
        </SimplebarReactClient>

        <div className="bg-light bg-opacity-50 p-2">
          <form className="needs-validation" name="chat-form" id="chat-form" onSubmit={handleSubmit(sendChatMessage)}>
            <Row className="align-items-center">
              <Col className="mb-2 mb-sm-0 d-flex">
                <div className="input-group flex-nowrap">
                  <Dropdown drop="up">
                    <DropdownToggle
                      type="button"
                      className="btn btn-sm btn-primary rounded-start d-flex align-items-center input-group-text content-none">
                      <IconifyIcon width={18} height={27} icon="ri:emotion-line" className="fs-18" />
                    </DropdownToggle>
                    <DropdownMenu className="p-0 rounded-4">
                      <EmojiPicker
                        onEmojiClick={(emojiObject) => setValue('newMessage', (getValues('newMessage') || '') + emojiObject.emoji, { shouldValidate: false })}
                        autoFocusSearch={false}
                      />
                    </DropdownMenu>
                  </Dropdown>
                  <TextFormInput
                    noValidate
                    control={control}
                    name="newMessage"
                    type="text"
                    autoComplete="off"
                    containerClassName="w-100"
                    className="border-0 chat-message-input"
                    placeholder="Mesajınızı yazın..."
                  />
                </div>
              </Col>
              <Col sm={'auto'}>
                <div className="d-flex gap-2">
                  <Button variant="soft-success" size="sm">
                    <IconifyIcon icon="ri:attachment-2" width={18} height={27} className="fs-18" />
                  </Button>
                  <Button variant="soft-warning" size="sm">
                    <IconifyIcon icon="ri:video-on-line" width={18} height={27} className="fs-18" />
                  </Button>
                  <button type="submit" className="btn btn-primary btn-sm chat-send">
                    <IconifyIcon icon="ri:send-plane-2-line" width={18} height={18} className=" fs-18" />
                  </button>
                </div>
              </Col>
            </Row>
          </form>
        </div>
      </div>
    </Card>
  )
}

export default ChatArea

export default ChatArea
