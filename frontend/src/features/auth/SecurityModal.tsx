import { Modal } from '@/components/Modal';
import type { UserProfile } from '@/types';
import { SessionList } from './SessionList';

export function SecurityModal({ user, onClose }: { user: UserProfile; onClose: () => void }) {
  return (
    <Modal
      title="Account Security"
      subtitle={`${user.full_name} · ${user.role} · ${user.email}`}
      width="2xl"
      onClose={onClose}
    >
      <div className="mt-5">
        <SessionList />
      </div>
    </Modal>
  );
}
