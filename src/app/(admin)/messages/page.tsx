import { Row } from 'react-bootstrap'
import PageTitle from '@/components/PageTitle'
import { ChatProvider } from '@/context/useChatContext'
import type { Metadata } from 'next'
import ChatApp from './components/ChatApp'
export const dynamic = 'force-dynamic'

export const metadata: Metadata = { title: 'Mesajlar' }

const ChatPage = () => {
  return (
    <>
      <PageTitle title="Mesajlar" subName="Emlak" />
      <Row className="g-1">
        <ChatProvider>
          <ChatApp />
        </ChatProvider>
      </Row>
    </>
  )
}

export default ChatPage
