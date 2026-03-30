const FallbackLoading = () => {
  return (
    <div className="d-flex align-items-center justify-content-center min-vh-50 py-5">
      <div className="text-center">
        <div className="spinner-border text-primary" role="status" />
        <p className="mt-2 text-muted small mb-0">Yükleniyor...</p>
      </div>
    </div>
  )
}

export default FallbackLoading
