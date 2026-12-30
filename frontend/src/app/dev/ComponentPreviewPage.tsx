import { useState } from 'react';
import {
  Button,
  Card,
  EmptyState,
  ErrorState,
  Modal,
  ScreenLayout,
  Spinner,
  StatusBadge,
  TextField,
  useToast,
} from '../../design-system';

/** Development only: not part of the production build. The text here is sample labelling. */
export function ComponentPreviewPage() {
  const [modalOpen, setModalOpen] = useState(false);
  const showToast = useToast();

  return (
    <ScreenLayout title="Component preview">
      <Card>
        <h2>Buttons</h2>
        <Button>Primary</Button> <Button variant="secondary">Secondary</Button>{' '}
        <Button variant="danger">Danger</Button> <Button loading>Loading</Button>{' '}
        <Button size="lg">Large</Button>
      </Card>
      <Card>
        <h2>Status badges</h2>
        <StatusBadge label="Neutral" /> <StatusBadge tone="active" label="Active" />{' '}
        <StatusBadge tone="done" label="Done" /> <StatusBadge tone="danger" label="Problem" />
      </Card>
      <Card>
        <h2>Text fields</h2>
        <TextField label="Field label" hint="A short hint" />
        <TextField label="Field with an error" error="Explain what to fix" />
      </Card>
      <Card>
        <h2>Pop-up and notifications</h2>
        <Button onClick={() => setModalOpen(true)}>Open pop-up</Button>{' '}
        <Button variant="secondary" onClick={() => showToast({ message: 'Sample notification' })}>
          Show notification
        </Button>{' '}
        <Button
          variant="secondary"
          onClick={() => showToast({ message: 'Sample error', tone: 'danger' })}
        >
          Show error
        </Button>
      </Card>
      <Spinner />
      <EmptyState title="Empty state" description="Shown when there is nothing to list." />
      <ErrorState description="Shown when something fails." onRetry={() => undefined} />

      <Modal
        open={modalOpen}
        title="Sample pop-up"
        onClose={() => setModalOpen(false)}
        footer={
          <>
            <Button variant="secondary" onClick={() => setModalOpen(false)}>
              Cancel
            </Button>
            <Button onClick={() => setModalOpen(false)}>Confirm</Button>
          </>
        }
      >
        <p>Press Escape or a button to close.</p>
      </Modal>
    </ScreenLayout>
  );
}
