'use client'

import { Card, CardBody, CardHeader, CardTitle, Col, FormCheck, Row } from 'react-bootstrap'
import { useLayoutContext } from '@/context/useLayoutContext'
import type { MenuType, ThemeType } from '@/types/context'

const THEME_OPTIONS: ThemeType[] = ['light', 'dark']
const MENU_SIZE_OPTIONS: Array<{ label: string; value: MenuType['size'] }> = [
  { label: 'Varsayılan', value: 'default' },
  { label: 'Daraltılmış', value: 'condensed' },
  { label: 'Gizli', value: 'hidden' },
  { label: 'Küçük (Üzerine Gelince Açık)', value: 'sm-hover-active' },
  { label: 'Küçük (Üzerine Gelince)', value: 'sm-hover' },
]

const SettingsPage = () => {
  const {
    theme,
    topbarTheme,
    menu,
    changeTheme,
    changeTopbarTheme,
    changeMenu,
    resetSettings,
  } = useLayoutContext()

  return (
    <div className="container-fluid">
      <Row className="g-3">
        <Col xl={4} md={6}>
          <Card>
            <CardHeader>
              <CardTitle as="h5" className="mb-0">
                Renk Temasi
              </CardTitle>
            </CardHeader>
            <CardBody>
              {THEME_OPTIONS.map((item) => (
                <FormCheck
                  key={item}
                  type="radio"
                  id={`layout-theme-${item}`}
                  name="layout-theme"
                  label={item === 'light' ? 'Açık' : 'Koyu'}
                  checked={theme === item}
                  onChange={() => changeTheme(item)}
                  className="mb-2"
                />
              ))}
            </CardBody>
          </Card>
        </Col>

        <Col xl={4} md={6}>
          <Card>
            <CardHeader>
              <CardTitle as="h5" className="mb-0">
                Topbar Rengi
              </CardTitle>
            </CardHeader>
            <CardBody>
              {THEME_OPTIONS.map((item) => (
                <FormCheck
                  key={item}
                  type="radio"
                  id={`topbar-theme-${item}`}
                  name="topbar-theme"
                  label={item === 'light' ? 'Açık' : 'Koyu'}
                  checked={topbarTheme === item}
                  onChange={() => changeTopbarTheme(item)}
                  className="mb-2"
                />
              ))}
            </CardBody>
          </Card>
        </Col>

        <Col xl={4} md={6}>
          <Card>
            <CardHeader>
              <CardTitle as="h5" className="mb-0">
                Sol Menu Rengi
              </CardTitle>
            </CardHeader>
            <CardBody>
              {THEME_OPTIONS.map((item) => (
                <FormCheck
                  key={item}
                  type="radio"
                  id={`menu-theme-${item}`}
                  name="menu-theme"
                  label={item === 'light' ? 'Açık' : 'Koyu'}
                  checked={menu.theme === item}
                  onChange={() => changeMenu.theme(item)}
                  className="mb-2"
                />
              ))}
            </CardBody>
          </Card>
        </Col>

        <Col xl={6} md={6}>
          <Card>
            <CardHeader>
              <CardTitle as="h5" className="mb-0">
                Sol Menu Boyutu
              </CardTitle>
            </CardHeader>
            <CardBody>
              {MENU_SIZE_OPTIONS.map((item) => (
                <FormCheck
                  key={item.value}
                  type="radio"
                  id={`menu-size-${item.value}`}
                  name="menu-size"
                  label={item.label}
                  checked={menu.size === item.value}
                  onChange={() => changeMenu.size(item.value)}
                  className="mb-2"
                />
              ))}
            </CardBody>
          </Card>
        </Col>

        <Col xl={6} md={6}>
          <Card>
            <CardHeader>
              <CardTitle as="h5" className="mb-0">
                Aksiyon
              </CardTitle>
            </CardHeader>
            <CardBody>
              <button type="button" className="btn btn-danger" onClick={resetSettings}>
                Tüm ayarları sıfırla
              </button>
            </CardBody>
          </Card>
        </Col>
      </Row>
    </div>
  )
}

export default SettingsPage
