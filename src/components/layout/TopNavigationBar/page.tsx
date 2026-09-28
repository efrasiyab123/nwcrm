import IconifyIcon from '@/components/wrappers/IconifyIcon'
import LeftSideBarToggle from './components/LeftSideBarToggle'
import ProfileDropdown from './components/ProfileDropdown'
import TopSearchForm from './components/TopSearchForm'
import ThemeCustomizerToggle from './components/ThemeCustomizerToggle'
import Notifications from './components/Notifications'
import ReminderCenter from '@/components/crm/ReminderCenter'
import AssistantPanel from '@/components/crm/AssistantPanel'
import ThemeModeToggle from './components/ThemeModeToggle'
import MaximizeScreen from './components/MaximizeScreen'
import { Container } from 'react-bootstrap'

const page = () => {
  return (
    <>
    <header>
      <div className="topbar">
        <Container fluid>
          <div className="navbar-header">
            <div className="d-flex align-items-center gap-2">
              <LeftSideBarToggle />
              <TopSearchForm />
            </div>
            <div className="d-flex align-items-center gap-1">
              <ThemeModeToggle />

              <MaximizeScreen />

              <Notifications />
              <ReminderCenter />

              <ThemeCustomizerToggle />

              <ProfileDropdown />
            </div>
          </div>
        </Container>
      </div>
    </header>
    <AssistantPanel />
    </>
  )
}

export default page
