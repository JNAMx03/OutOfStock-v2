// Pregunta antes de una acción delicada. Devuelve true si la persona aceptó.

import { alertController } from '@ionic/vue';

export async function confirmAction(header: string, message: string, action: string): Promise<boolean> {
  const alert = await alertController.create({
    header,
    message,
    buttons: [{ text: 'Cancelar', role: 'cancel' }, { text: action, role: 'confirm' }],
  });
  await alert.present();
  return (await alert.onDidDismiss()).role === 'confirm';
}
