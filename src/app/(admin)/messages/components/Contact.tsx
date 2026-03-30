import IconifyIcon from '@/components/wrappers/IconifyIcon'
import SimplebarReactClient from '@/components/wrappers/SimplebarReactClient'
import AppAvatar from '@/components/ui/AppAvatar'
import type { UserType } from '@/types/data'
import { toast } from 'react-toastify'

type ContactProps = {
  users: UserType[]
  onUserSelect: (user: UserType) => void
}

const Contact = ({ users, onUserSelect }: ContactProps) => {
  return (
    <SimplebarReactClient className="px-2 mb-3 chat-setting-height">
      <div className="d-flex flex-column h-100 border-bottom">
        <div
          className="d-flex align-items-center justify-content-between bg-light bg-opacity-75 p-2 mb-1 rounded cursor-pointer"
          role="button"
          tabIndex={0}
          onClick={() => toast.info('Yeni kişi ekleme formu yakında eklenecek.')}
          onKeyDown={(e) => e.key === 'Enter' && toast.info('Yeni kişi ekleme formu yakında eklenecek.')}>
            <div className="position-relative">
              <div className="avatar flex-shrink-0">
                <span className="avatar-title bg-primary text-white fs-4 rounded-circle">
                  <IconifyIcon icon="ri:user-add-line" />
                </span>
              </div>
            </div>
            <div className="d-block ms-3 flex-grow-1">
              <h5 className="mb-0 fw-medium">Yeni Kişi Ekle</h5>
            </div>
            <IconifyIcon icon="solar:qr-code-bold-duotone" className="fs-20 text-primary" />
          </div>
      </div>

      {users.map((contact, idx) => (
        <div
          className={`d-flex flex-column h-100 ${users.length - 1 !== idx ? 'border-bottom' : ''}`}
          key={contact.id}>
          <div
            className="d-flex align-items-center p-2 mb-1 rounded cursor-pointer"
            role="button"
            tabIndex={0}
            onClick={() => onUserSelect(contact)}
            onKeyDown={(e) => e.key === 'Enter' && onUserSelect(contact)}>
            <div className="position-relative">
              <AppAvatar src={typeof contact.avatar === 'string' ? contact.avatar : ''} alt={contact.name} size={36} className="avatar rounded-circle flex-shrink-0" />
            </div>
            <div className="d-block ms-3 flex-grow-1">
              <div className="d-flex justify-content-between align-items-center mb-1">
                <h5 className="mb-0">{contact.name}</h5>
              </div>
              <div className="d-flex justify-content-between align-items-center">
                <p className="mb-0 text-muted d-flex align-items-center gap-1">
                  {contact.message ? `${contact.message.slice(0, 25)}...` : 'Sohbet başlat...'}
                </p>
              </div>
            </div>
          </div>
        </div>
      ))}
    </SimplebarReactClient>
  )
}

export default Contact
