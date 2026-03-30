import { Card, CardBody, CardHeader, CardTitle } from 'react-bootstrap'
import DropzoneFormInput from './from/DropzoneFormInput'
import { UploadFileType } from '@/types/component-props'

type FileUploadProps = {
  title: string
  children?: React.ReactNode
  onFileUpload?: (files: UploadFileType[]) => void
  enableCoverSelect?: boolean
  coverFileName?: string | null
  onCoverSelect?: (file: UploadFileType | null) => void
}

const FileUpload = ({ title, children, onFileUpload, enableCoverSelect, coverFileName, onCoverSelect }: FileUploadProps) => {
  return (
    <Card>
      <CardHeader>
        <CardTitle as={'h4'}>{title}</CardTitle>
      </CardHeader>
      <CardBody>
        <DropzoneFormInput
          className="py-5"
          iconProps={{ icon: 'bx:cloud-upload', height: 48, width: 48, className: 'mb-4 text-primary' }}
          text="Resimleri buraya bırakın veya tıklayıp seçin"
          helpText={<span className="text-muted fs-13 ">(1600 x 1200 (4:3) önerilir. PNG, JPG ve GIF dosyaları kabul edilir.)</span>}
          showPreview
          onFileUpload={onFileUpload}
          enableCoverSelect={enableCoverSelect}
          coverFileName={coverFileName}
          onCoverSelect={onCoverSelect}
        />
        {children}
      </CardBody>
    </Card>
  )
}

export default FileUpload
