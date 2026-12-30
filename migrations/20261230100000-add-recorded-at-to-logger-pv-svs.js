'use strict';
/** @type {import('sequelize-cli').Migration} */
module.exports = {
  async up(queryInterface, Sequelize) {
    await queryInterface.addColumn('logger_pv_svs', 'recorded_at', {
      type: Sequelize.DATE,
      allowNull: true
    });

    // Existing rows were recorded in Asia/Jakarta (WIB, UTC+7); convert to UTC.
    await queryInterface.sequelize.query(`
      UPDATE logger_pv_svs
      SET recorded_at = (tanggal + waktu) AT TIME ZONE 'Asia/Jakarta'
      WHERE recorded_at IS NULL
        AND tanggal IS NOT NULL
        AND waktu IS NOT NULL;
    `);

    // Keep legacy tanggal/waktu columns aligned with the canonical UTC timestamp.
    await queryInterface.sequelize.query(`
      UPDATE logger_pv_svs
      SET tanggal = (recorded_at AT TIME ZONE 'UTC')::date,
          waktu = (recorded_at AT TIME ZONE 'UTC')::time
      WHERE recorded_at IS NOT NULL;
    `);

    await queryInterface.changeColumn('logger_pv_svs', 'recorded_at', {
      type: Sequelize.DATE,
      allowNull: false
    });
    await queryInterface.addIndex('logger_pv_svs', ['recorded_at'], {
      name: 'logger_pv_svs_recorded_at_idx'
    });
  },

  async down(queryInterface, Sequelize) {
    await queryInterface.sequelize.query(`
      UPDATE logger_pv_svs
      SET tanggal = (recorded_at AT TIME ZONE 'Asia/Jakarta')::date,
          waktu = (recorded_at AT TIME ZONE 'Asia/Jakarta')::time
      WHERE recorded_at IS NOT NULL;
    `);
    await queryInterface.removeIndex('logger_pv_svs', 'logger_pv_svs_recorded_at_idx');
    await queryInterface.removeColumn('logger_pv_svs', 'recorded_at');
  }
};
